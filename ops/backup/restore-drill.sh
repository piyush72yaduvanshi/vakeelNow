#!/usr/bin/env bash
# Restore only into a newly provisioned disposable database. No DROP or --clean.
set -euo pipefail
umask 077
[[ "${SYNTHETIC_ONLY:-}" == true && "${APPROVE_DISPOSABLE_RESTORE:-}" == true ]] || { echo "Disposable restore approval required" >&2; exit 1; }
: "${PGDATABASE:?Set disposable target database name}" "${BACKUP_BUNDLE:?Set existing backup bundle path}"
[[ "$PGDATABASE" =~ ^vakeelnow_restore_[a-z0-9_]+$ ]] || { echo "Refusing non-disposable database" >&2; exit 1; }
[[ -f "$BACKUP_BUNDLE/database.dump.cms" && -f "$BACKUP_BUNDLE/SHA256SUMS" ]] || { echo "Incomplete backup" >&2; exit 1; }
# Accept only the exact expected checksum manifest format.
expected=$(cat "$BACKUP_BUNDLE/SHA256SUMS")
[[ "$expected" =~ ^[a-f0-9]{64}\ \ database\.dump\.cms$ ]] || { echo "Invalid checksum manifest" >&2; exit 1; }
(cd "$BACKUP_BUNDLE"; sha256sum --check --status SHA256SUMS)
# The database must be blank (no user relations, functions or custom schemas).
empty=$(psql -X -At -v ON_ERROR_STOP=1 -c "SELECT NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema','pg_toast') AND n.nspname NOT LIKE 'pg_temp_%') AND NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema')) AND NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname NOT IN ('public','pg_catalog','information_schema','pg_toast') AND nspname NOT LIKE 'pg_temp_%')")
[[ "$empty" == t ]] || { echo "Refusing nonempty restore database" >&2; exit 1; }
# Verify authenticated decryption completes before restoring. The operator MUST
# choose private encrypted storage or memory-backed RESTORE_TMP_DIRECTORY.
: "${RESTORE_TMP_DIRECTORY:?Private encrypted or memory-backed temporary directory required}"
temp=$(mktemp -d "$RESTORE_TMP_DIRECTORY/vn-restore.XXXXXXXX")
trap 'rm -rf -- "$temp"' EXIT
: "${BACKUP_CERTIFICATE:?Set recipient certificate file}" "${BACKUP_PRIVATE_KEY:?Set private recipient key file}"
openssl cms -decrypt -binary -inform DER -in "$BACKUP_BUNDLE/database.dump.cms" -recip "$BACKUP_CERTIFICATE" -inkey "$BACKUP_PRIVATE_KEY" -out "$temp/database.dump"
pg_restore --list "$temp/database.dump" >/dev/null
pg_restore --exit-on-error --single-transaction --dbname="$PGDATABASE" "$temp/database.dump"
printf 'Disposable restore completed. Compare schema, grants and synthetic record invariants.\n'
