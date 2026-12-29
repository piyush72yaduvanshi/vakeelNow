#!/usr/bin/env bash
# Dedicated fictional staging only. Uses libpq environment/PGPASSFILE and a trusted pinned CMS public certificate.
set -euo pipefail
umask 077
[[ "${SYNTHETIC_ONLY:-}" == true && "${APPROVE_SYNTHETIC_BACKUP:-}" == true ]] || { echo "Synthetic backup approval required" >&2; exit 1; }
: "${PGDATABASE:?Set source database name}" "${BACKUP_DIRECTORY:?Set private backup directory}" "${BACKUP_CERTIFICATE:?Set trusted recipient certificate file}" "${BACKUP_CERT_SHA256:?Set pinned SHA256 certificate fingerprint}"
[[ "$PGDATABASE" =~ ^vakeelnow_[a-z0-9_]+$ && "$BACKUP_CERT_SHA256" =~ ^[[:xdigit:]]{64}$ ]] || { echo "Invalid source or recipient" >&2; exit 1; }
actual=$(openssl x509 -in "$BACKUP_CERTIFICATE" -noout -fingerprint -sha256 | cut -d= -f2 | tr -d ':' | tr '[:upper:]' '[:lower:]')
[[ "$actual" == "${BACKUP_CERT_SHA256,,}" ]] || { echo "Recipient certificate mismatch" >&2; exit 1; }
openssl x509 -in "$BACKUP_CERTIFICATE" -noout -checkend 0 >/dev/null
[[ -d "$BACKUP_DIRECTORY" && ! -L "$BACKUP_DIRECTORY" ]] || { echo "Private backup directory required" >&2; exit 1; }
work=$(mktemp -d "$BACKUP_DIRECTORY/.partial.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
# Encrypt directly: no plain dump written to disk by this script.
pg_dump --format=custom --lock-wait-timeout=5s | openssl cms -encrypt -aes-256-gcm -binary -outform DER -stream -recip "$BACKUP_CERTIFICATE" -out "$work/database.dump.cms"
test -s "$work/database.dump.cms"
(cd "$work"; sha256sum database.dump.cms > SHA256SUMS)
stamp=$(date -u +%Y%m%dT%H%M%SZ)
name="backup-$stamp-${work##*.}"
mv -- "$work" "$BACKUP_DIRECTORY/$name"
printf '%s\n' "$BACKUP_DIRECTORY/$name"
