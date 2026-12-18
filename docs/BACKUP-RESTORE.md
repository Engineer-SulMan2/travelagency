# Backups, restore and account recovery

Three layers protect the data:

1. **Neon point-in-time restore** - rewind the live database to a moment in the recent past (for "someone deleted the wrong thing an hour ago").
2. **Nightly encrypted dump** - `.github/workflows/db-backup.yml` saves a full copy every night for 30 days (for "the Neon project itself is gone or corrupted").
3. **Restore check** - every night the workflow also restores that dump into a scratch database and fails (GitHub emails you) if it cannot.

## One-time setup

1. **Direct connection string.** In the Neon console open the project, click *Connect*, turn **off** "Connection pooling" and copy the string. The host must NOT contain `-pooler`. `pg_dump` does not work through the pooler.
2. In GitHub: *Settings -> Secrets and variables -> Actions -> New repository secret*
   - `DATABASE_URL_DIRECT` = the direct string from step 1
   - `BACKUP_PASSPHRASE` = a long random passphrase (for example 6 random words). **Write it on paper / in a password manager. Without it every backup is unreadable.**
3. Optional: *Variables* tab -> `PG_MAJOR` = your Neon Postgres major version (Neon console shows it). Default is `17`. If the first run fails with "server version mismatch", set this to the version in the message.
4. *Actions -> Database backup -> Run workflow* once by hand and confirm it turns green. A green run shows "Tables restored / Users" in its summary.

## Keep these OFFLINE (separate from GitHub and Vercel)

| Secret | Why |
| --- | --- |
| `BACKUP_PASSPHRASE` | opens the nightly backups |
| `DATA_ENCRYPTION_KEY` | passport numbers in the database are encrypted with it; a restored database is useless for them without it |
| `AUTH_SECRET` | if it changes, everyone is signed out and 2FA backup codes stop working |

## Restore from a nightly backup

Never restore over the live database. Restore to a new one, check it, then switch.

1. GitHub -> *Actions -> Database backup* -> pick the run -> download the artifact (a zip containing `db-backup-<date>.dump.gpg`). Unzip it.
2. Decrypt:
   ```
   gpg --output restore.dump --decrypt db-backup-<date>.dump.gpg
   ```
   (it asks for `BACKUP_PASSPHRASE`)
3. In Neon create a **new project or branch** and copy its *direct* connection string.
4. Load it:
   ```
   pg_restore --no-owner --no-privileges --dbname "<NEW_DIRECT_URL>" restore.dump
   ```
   Warnings about extensions or ownership are normal. Use the same Postgres client major version as the dump.
5. Check it: connect and run `select count(*) from users;` and open a few bookings.
6. In Vercel replace `DATABASE_URL` (and the direct URL if you use one) with the new database, redeploy.

## Oops restore with Neon (recent mistakes)

Neon console -> your project/branch -> **Restore** -> choose a time before the mistake. How far back you can go depends on your Neon plan (see *Settings -> Storage -> restore window*). Do this first for "something was deleted a few hours ago"; use the nightly dump for anything older.

## Practice once every 3 months

Do the "Restore from a nightly backup" steps into a throw-away Neon branch and delete it afterwards. A backup you have never restored is only a hope.

## Lost phone / lost authenticator

- **Has backup codes:** on the login page choose *Lost your phone? Use a backup code*, sign in, then *Security -> Authenticator app* and generate new codes (and set up the new phone: disable, then set up again).
- **Team member (sub-agent) lost phone and codes:** an Agency Admin opens *Security -> Team - authenticator app reset* and presses *Reset 2FA* (needs the admin's password).
- **Admin lost phone and codes:** run this in the Neon SQL editor (replace the email), then sign in with the emailed code. The admin pages will ask to set up the authenticator again.
  ```sql
  DELETE FROM "backup_codes" WHERE "userId" = (SELECT id FROM "users" WHERE email = 'admin@example.com');
  UPDATE "users" SET "totpEnabled" = false, "totpSecret" = NULL WHERE email = 'admin@example.com';
  ```
  Only do this after you are sure the request really comes from that admin.

## Notes

- The workflow runs on GitHub's schedule. GitHub may pause scheduled workflows on public repositories after a long period without activity; if you ever get no backups, open *Actions* and re-enable it. A failed run emails the repository owner.
- Artifacts count against your GitHub storage quota. The dump is compressed, but check *Settings -> Billing* if your database grows a lot.
