#!/usr/bin/env bash
set -euo pipefail

# TRUVO Oracle Cloud Ampere A1 VM (Ubuntu 24.04 LTS ARM64) Bootstrap Script
# Run as root or with sudo on a fresh OCI VM.

if [[ "${EUID}" -ne 0 ]]; then
  echo "Please run as root (sudo bash vm-bootstrap.sh)" >&2
  exit 1
fi

apt-get update -y
apt-get upgrade -y
apt-get install -y ca-certificates curl gnupg ufw fail2ban jq unattended-upgrades

# Install Docker Engine + Compose plugin from Docker's official Ubuntu ARM64 repository
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" > /etc/apt/sources.list.d/docker.list
apt-get update -y
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker

# Create dedicated deployment directories with strict permissions
mkdir -p /opt/truvo/app /opt/truvo/secrets/oracle-wallet /opt/truvo/backups
chmod 700 /opt/truvo/secrets /opt/truvo/secrets/oracle-wallet /opt/truvo/backups

# Configure UFW firewall (only SSH 22, HTTP 80, HTTPS 443)
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# Harden SSH (key-only authentication, disable root login)
cat <<'EOF' > /etc/ssh/sshd_config.d/99-truvo-hardening.conf
PermitRootLogin no
PasswordAuthentication no
ChallengeResponseAuthentication no
PubkeyAuthentication yes
X11Forwarding no
EOF
systemctl reload ssh || systemctl reload sshd

echo "TRUVO VM bootstrap complete. Next steps:"
echo "1. Copy Oracle ADB wallet files into /opt/truvo/secrets/oracle-wallet (chmod 600)."
echo "2. Create /opt/truvo/secrets/backend.env (chmod 600) from backend/.env.example."
echo "3. Open OCI Security List / NSG ingress rules ONLY for TCP 22 (your IP), 80, and 443."
