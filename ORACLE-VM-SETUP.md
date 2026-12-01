# TRUVO Oracle Cloud Always Free Ampere A1 VM Setup

## 1. Provision the Compute Instance
1. In OCI Console (`ap-singapore-1`), open **Compute → Instances → Create Instance**.
2. **Name:** `truvo-api-vm`
3. **Image:** Ubuntu `24.04` Minimal/Standard **aarch64 (ARM64)**
4. **Shape:** `VM.Standard.A1.Flex` (Always Free) — **2 OCPUs, 12 GB RAM** (fits within Oracle's Always Free allocation).
5. **Networking:** Assign a **Reserved Public IP** so DNS (`api.example.com`) and Autonomous Database IP allowlists remain stable across reboots.
6. **SSH Keys:** Upload your Ed25519 public key. Never enable password authentication.

## 2. Bootstrap & Harden the VM
SSH into the VM and run the included bootstrap script:
```bash
sudo bash infrastructure/scripts/vm-bootstrap.sh
```
This installs Docker Engine + Docker Compose plugin, enables UFW (`22`, `80`, `443` only), installs `fail2ban` and `unattended-upgrades`, hardens SSH, and creates `/opt/truvo/secrets` (`chmod 700`).

## 3. Place Secrets & Wallet Outside Git
1. Upload the Autonomous Database wallet ZIP to `/opt/truvo/secrets/oracle-wallet/` and restrict permissions:
   ```bash
   chmod 700 /opt/truvo/secrets/oracle-wallet
   chmod 600 /opt/truvo/secrets/oracle-wallet/*
   ```
2. Copy `backend/.env.example` to `/opt/truvo/secrets/backend.env` (`chmod 600`) and populate `ORACLE_USER`, `ORACLE_PASSWORD`, `ORACLE_CONNECT_STRING`, `ORACLE_WALLET_PASSWORD`, `SESSION_SECRET`, `ALLOWED_ORIGINS`, and `OCI_NAMESPACE`.
3. Point your DNS `A` record (`api.example.com`) to the VM's Reserved Public IP.
