#!/bin/sh
# Container entrypoint (see Dockerfile CMD).
#
# The database lives on a Railway volume, which only one deployment can mount
# at a time, so Railway stops the old container before this one boots and the
# site is down until `npm start` is listening. Only what the app needs before
# it can serve runs first; the rest runs in the background once it's starting.
#
# Before serving (blocking):
#   db:backup  - only when a migration is pending, so a bad migration can be
#                rolled back from a snapshot taken just before it.
#   db:migrate - schema the new code expects; a failure stops the deploy.
#   db:seed    - catalog reload. Skips itself in under a second when its
#                inputs haven't changed. When they have (~1 min), it still runs
#                here: it's one long write transaction, and better-sqlite3 is
#                synchronous, so app writes during it (page-view beacons, avoid
#                lists) would block the server for seconds at a time.
#                A bad seed never touches user tables and is undone by
#                redeploying the previous commit.
# After the server starts (background, failures logged, never fatal):
#   db:backup      - the routine per-deploy snapshot (~15-20 s), when it
#                    wasn't already taken above. VACUUM INTO is a read, so
#                    it's safe alongside the app.
#   enrich:pubchem - optional metadata lookups (~20 s of network calls).
set -e

# db:pending exits 10 when nothing is pending; anything else (pending, or the
# check itself failing) takes the snapshot first, to be safe.
backup_done=0
pending=0
npm run -s db:pending || pending=$?
if [ "$pending" != 10 ]; then
  npm run db:backup || echo "[boot] pre-migration db:backup failed; migrating anyway" >&2
  backup_done=1
fi

npm run db:migrate
npm run db:seed

(
  if [ "$backup_done" = 0 ]; then
    npm run db:backup || echo "[boot] background db:backup failed (site unaffected)" >&2
  fi
  npm run enrich:pubchem || echo "[boot] background enrich:pubchem failed (site unaffected)" >&2
  echo "[boot] background tasks finished"
) &

exec npm start
