# TRUVO Oracle Cloud Infrastructure (OCI) Setup

- **Tenancy:** `leorathu`
- **Home Region:** `ap-singapore-1` (Singapore)
- **Tier:** OCI Always Free resources only

## 1. Compartment & Network
1. Create a dedicated compartment `truvo-prod` under the root compartment.
2. Create a VCN (`truvo-vcn`, `10.0.0.0/16`) with a public subnet (`10.0.1.0/24`) for the Ampere A1 VM.
3. Configure the Network Security Group (NSG) / Security List:
   - **Ingress:** TCP `22` (restricted to your admin IP/CIDR), TCP `80` (`0.0.0.0/0` for ACME HTTP-01 + HTTPS redirect), TCP `443` (`0.0.0.0/0` for HTTPS API).
   - **Deny all other inbound ports** (never expose `3001` or `1522` publicly).
   - **Egress:** Allow outbound HTTPS (`443`) and Autonomous DB mTLS (`1522`) to Oracle Services Network / ADB endpoint.

## 2. Private Object Storage (`truvo-assets` & `truvo-backups`)
1. Open **Storage → Object Storage → Buckets** in `ap-singapore-1`.
2. Create two **Private** buckets (Standard tier, **Public Access: Disabled**):
   - `truvo-assets` — private workspace & project files under `organizations/{orgId}/{category}/`.
   - `truvo-backups` — encrypted logical Oracle database backups.
3. Enable Object Versioning or lifecycle retention rules (e.g., delete backup objects older than 30 days).

## 3. IAM Dynamic Group & Instance Principals (Recommended)
Avoid static OCI API keys on the VM by authenticating via Instance Principals:
1. Create a Dynamic Group `truvo-backend-vm`:
   ```text
   ALL {instance.compartment.id = '<TRUVO_COMPARTMENT_OCID>'}
   ```
2. Create an IAM Policy `truvo-backend-storage-policy` in `truvo-prod`:
   ```text
   Allow dynamic-group truvo-backend-vm to manage objects in compartment truvo-prod where any {target.bucket.name='truvo-assets', target.bucket.name='truvo-backups'}
   ```
