# Uploads

Do not disable row-level security to make uploads work. Scripts that turned policies off are not part of setup.

Uploads run in server actions. Each object is stored at `{userId}/{fileId}` in the private `vault-files` bucket. The browser does not receive the file key.

If an upload fails:

1. Set `VAULT_ENCRYPTION_KEY` to a 32-byte base64 value.
2. Run `database/restore-security.sql` in the Supabase SQL editor.
3. Confirm the `vault-files` bucket is private.
