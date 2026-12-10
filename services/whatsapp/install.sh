#!/bin/bash
set -euo pipefail
trap 'systemctl stop acrostella-whatsapp.service 2>/dev/null || true' ERR
cd /opt/acrostella-whatsapp
test -f /var/lib/acrostella-budget/bootstrap-ready
install -m 644 acrostella-budget.service /etc/systemd/system/
install -m 644 acrostella-whatsapp.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now acrostella-budget.service
sleep 3
systemctl is-active --quiet acrostella-budget.service
if ! test -x /usr/local/bin/node; then
  curl -6 --fail --silent --show-error https://nodejs.org/dist/v24.21.0/node-v24.21.0-linux-x64.tar.xz -o /tmp/acrostella-node.tar.xz
  curl -6 --fail --silent --show-error https://nodejs.org/dist/v24.21.0/SHASUMS256.txt -o /tmp/acrostella-node-shasums
  expected=$(awk '$2 == "node-v24.21.0-linux-x64.tar.xz" {print $1}' /tmp/acrostella-node-shasums)
  test -n "$expected"
  echo "$expected  /tmp/acrostella-node.tar.xz" | sha256sum --check --status
  tar -xJf /tmp/acrostella-node.tar.xz --strip-components=1 -C /usr/local
  rm /tmp/acrostella-node.tar.xz /tmp/acrostella-node-shasums
fi
# Frozen reviewed dependency graph, including the official Baileys package.
npm ci --omit=dev --no-audit --no-fund
id acrostella &>/dev/null || useradd --system --home-dir /var/lib/acrostella-whatsapp --shell /usr/sbin/nologin acrostella
install -d -m 700 -o acrostella -g acrostella /var/lib/acrostella-whatsapp
test -f /etc/acrostella-whatsapp.env
chmod 600 /etc/acrostella-whatsapp.env
chown -R root:root /opt/acrostella-whatsapp
systemctl enable --now acrostella-whatsapp.service
systemctl is-active --quiet acrostella-whatsapp.service
