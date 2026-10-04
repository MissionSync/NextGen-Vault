# Vault setup check

Do not turn off row-level security on the database or the storage bucket.

1. Create a private `vault-files` bucket.
2. Run the SQL files listed in the README, ending with `database/restore-security.sql`.
3. Set `VAULT_ENCRYPTION_KEY` in the app environment.

Object paths are `{userId}/{fileId}`. Public storage policies will reject those uploads, and they are no longer part of setup.
