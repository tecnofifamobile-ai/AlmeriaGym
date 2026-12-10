#!/bin/bash
set -euo pipefail
# Only a deliberately selected e2-micro / pd-standard is provisioned by the operator.
# Do not automatically upgrade its machine, disk, or networking when this fails.
trap 'systemctl poweroff' ERR
test -f /var/lib/acrostella-budget/bootstrap-ready && exit 0
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq nftables python3 curl ca-certificates xz-utils
mkdir -p /opt/acrostella-whatsapp /var/lib/acrostella-budget
chmod 700 /var/lib/acrostella-budget
systemctl disable --now unattended-upgrades.service apt-daily.timer apt-daily-upgrade.timer 2>/dev/null || true
systemctl disable --now google-cloud-ops-agent.service 2>/dev/null || true
mkdir -p /etc/systemd/journald.conf.d
printf '[Journal]\nSystemMaxUse=32M\nRuntimeMaxUse=16M\n' > /etc/systemd/journald.conf.d/acrostella.conf
systemctl restart systemd-journald
# Installed separately over authenticated IAP, before starting the WhatsApp worker.
touch /var/lib/acrostella-budget/bootstrap-ready
