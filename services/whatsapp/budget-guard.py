#!/usr/bin/env python3
"""Fail closed: reserve room for crashes and enforce quota in the kernel."""
import json
import os
import pathlib
import subprocess
import time
from datetime import datetime, timezone

ROOT = pathlib.Path('/var/lib/acrostella-budget')
STATE = ROOT / 'usage.json'
LIMIT = 400 * 1024 * 1024
RESERVE = 16 * 1024 * 1024


def outgoing():
    return sum(int(p.read_text()) for p in pathlib.Path('/sys/class/net').glob('*/statistics/tx_bytes') if p.parts[-3] != 'lo')


def save(value):
    temporary = STATE.with_suffix('.tmp')
    with temporary.open('w') as handle:
        json.dump(value, handle)
        handle.flush()
        os.fsync(handle.fileno())
    temporary.replace(STATE)
    fd = os.open(ROOT, os.O_DIRECTORY)
    os.fsync(fd)
    os.close(fd)


def enforce(remaining):
    exists = subprocess.run(['nft', 'list', 'table', 'inet', 'acrostella_budget'], capture_output=True).returncode == 0
    rules = ('delete table inet acrostella_budget\n' if exists else '') + f'''table inet acrostella_budget {{
      chain output {{
        type filter hook output priority -150; policy accept;
        oifname "lo" accept
        quota over {max(0, remaining)} bytes drop
      }}
    }}'''
    subprocess.run(['nft', '-f', '-'], input=rules, text=True, check=True)


def assert_budget(used, guard_present):
    if not guard_present:
        raise ValueError('Missing nftables budget guard: refusing network services')
    if used >= LIMIT - 1024 * 1024:
        raise ValueError(f'Monthly traffic budget exhausted: {used} bytes charged / {LIMIT} bytes limit')


def main():
    ready = pathlib.Path('/run/acrostella-budget-ready')
    ready.unlink(missing_ok=True)
    ROOT.mkdir(mode=0o700, exist_ok=True)
    month = datetime.now(timezone.utc).strftime('%Y-%m')
    counter = outgoing()
    if STATE.exists():
        state = json.loads(STATE.read_text())
        if type(state.get('used')) is not int or state['used'] < 0 or not isinstance(state.get('month'), str):
            raise ValueError('Invalid budget state')
        used = state['used'] if state['month'] == month else 0
    else:
        # Initial setup counts traffic emitted before the guard was installed.
        used = counter
    used += RESERVE
    save({'month': month, 'used': used})
    enforce(LIMIT - used)
    assert_budget(used, True)
    ready.touch(mode=0o644)
    while True:
        time.sleep(2)
        now = outgoing()
        # Counter reset without a new process must never grant a fresh budget.
        if now < counter:
            raise ValueError('Network counter reset')
        used += now - counter
        counter = now
        current_month = datetime.now(timezone.utc).strftime('%Y-%m')
        if current_month != month:
            month, used = current_month, RESERVE
            enforce(LIMIT - used)
        save({'month': month, 'used': used})
        assert_budget(used, subprocess.run(['nft', 'list', 'table', 'inet', 'acrostella_budget'], capture_output=True).returncode == 0)


if __name__ == '__main__':
    try:
        main()
    except Exception:
        # The disk remains, but the VM stops consuming billable compute hours.
        subprocess.run(['systemctl', 'poweroff'])
        raise
