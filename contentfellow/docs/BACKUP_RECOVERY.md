# Backup and recovery

| | Built in | With point-in-time recovery from your database host |
| --- | --- | --- |
| Most data you could lose | 24 hours, with a nightly backup | A few minutes |
| Time to be running again | Target 2 hours | Target 1 hour |

These are targets. A restore of the demo database (234,908 places) took 10 seconds here. Your time depends mostly on finding the key and a server. **Turn on point-in-time recovery before taking real payments.** The app cannot provide that itself.

## What a backup holds

The whole database and all uploads, encrypted with AES-256, plus a list with row counts and checksums. The key (`BACKUP_KEY`) is not in it. **Without the key nobody can open a backup, including you.** Keep it in two places away from the server.

## Every night

```cron
15 2 * * * cd /srv/contentfellow && IMAGE_TAG=$(cat .release) docker compose run --rm worker node_modules/.bin/tsx scripts/backup.ts --keep 30
```

This writes to the server's own disk. **Copy the files somewhere else** (another provider, with deletion protection). That copy is not built in. `.release` appears after the first `release.sh`; before that leave `IMAGE_TAG` out.

## Every month: prove it works

```bash
npm run restore -- <backup name> --check
```

Restores into a temporary database, compares the counts and removes it. The automated tests do the same on every change.

## After a disaster

1. Stop the app and worker. Tell people with a status page.
2. Get the last good backup and the key.
3. `npm run restore -- <backup name> --into contentfellow_new --files ./restored-uploads`. It never overwrites an existing database.
4. Point the three database addresses at the new database, and `UPLOAD_DIR` at the restored files.
5. Run `npm run db:migrate`, start, and check `/api/health` and Admin.
6. Compare payments with Stripe for the lost hours before restarting the worker, so nobody is paid twice. Stripe can send missed messages again: each is handled once.
7. Ask everyone to log in again if you suspect a break-in (INCIDENT_RESPONSE.md).
8. Repeat any privacy deletions made since that backup.
