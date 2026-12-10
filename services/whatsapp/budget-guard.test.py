import importlib.util
import pathlib
import os
import shlex
import subprocess
import tempfile
import time
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('budget_guard', pathlib.Path(__file__).with_name('budget-guard.py'))
guard = importlib.util.module_from_spec(spec)
spec.loader.exec_module(guard)


class BudgetGuardTests(unittest.TestCase):
    @unittest.skipUnless(os.name == 'posix', 'La unidad systemd se ejecuta en Linux')
    def test_worker_waits_for_guard_readiness_and_never_starts_without_it(self):
        unit = pathlib.Path(__file__).with_name('acrostella-whatsapp.service').read_text()
        line = next(line for line in unit.splitlines() if line.startswith('ExecStartPre='))
        with tempfile.TemporaryDirectory() as directory:
            ready = pathlib.Path(directory) / 'ready'
            command = shlex.split(line.split('=', 1)[1].replace('/run/acrostella-budget-ready', str(ready)))
            waiting = subprocess.Popen(command)
            try:
                time.sleep(0.25)
                self.assertIsNone(waiting.poll(), 'No debe fallar mientras la guardia se prepara')
                ready.touch()
                self.assertEqual(waiting.wait(timeout=3), 0)
            finally:
                if waiting.poll() is None:
                    waiting.kill()
                    waiting.wait()
            ready.unlink()
            command[1] = '0.3'
            self.assertNotEqual(subprocess.run(command, timeout=3).returncode, 0,
                                'Sin guardia preparada el worker no puede arrancar')

    def test_existing_ledger_is_not_reset_when_it_fits_revised_cap(self):
        guard.assert_budget(311429805 + guard.RESERVE * 2, True)

    def test_threshold_blocks_even_before_readiness(self):
        guard.assert_budget(guard.LIMIT - 1024 * 1024 - 1, True)
        for used in [guard.LIMIT - 1024 * 1024, guard.LIMIT, guard.LIMIT + guard.RESERVE]:
            with self.assertRaisesRegex(ValueError, 'Monthly traffic budget exhausted'):
                guard.assert_budget(used, True)

    def test_missing_firewall_is_a_distinct_blocker(self):
        with self.assertRaisesRegex(ValueError, 'Missing nftables budget guard'):
            guard.assert_budget(0, False)

    def test_kernel_quota_remains_a_hard_drop_rule(self):
        with patch.object(guard.subprocess, 'run') as run:
            run.return_value.returncode = 0
            guard.enforce(12345)
            rules = run.call_args.kwargs['input']
            self.assertIn('quota over 12345 bytes drop', rules)
            self.assertTrue(run.call_args.kwargs['check'])


if __name__ == '__main__':
    unittest.main()
