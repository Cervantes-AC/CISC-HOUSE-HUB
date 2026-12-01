#!/bin/sh
# Dumps the database once a day into /backups and removes old dumps.
# Run "sh /backup.sh once" for a single dump.
set -u

KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
EVERY_SECONDS="${BACKUP_EVERY_SECONDS:-86400}"

dump() {
    file="/backups/db_$(date +%Y%m%d_%H%M%S).dump"
    # Written under a temporary name, so a failed dump never looks like a backup.
    if pg_dump -h db -U "$POSTGRES_USER" -d "$POSTGRES_DB" -F c -f "$file.part" && mv "$file.part" "$file"; then
        echo "backup ok: $file ($(wc -c < "$file") bytes)"
        # Old dumps go only after a new one succeeded.
        find /backups -name 'db_*.dump' -mtime "+$KEEP_DAYS" -delete
    else
        rm -f "$file.part"
        echo "backup FAILED at $(date)" >&2
        return 1
    fi
}

umask 077

if [ "${1:-}" = "once" ]; then
    dump
    exit
fi

while true; do
    dump
    sleep "$EVERY_SECONDS"
done
