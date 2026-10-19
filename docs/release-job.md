# Scheduled release job

Status: not built. Settings are saved in `legacy_settings` and nothing else happens. No scheduler sends check-in email, and no code releases vault access. The product marks this **Coming soon** until the job below exists.

## What is stored today

`legacy_settings` is created in `database/beneficiary-updates.sql` and written by `updateLegacySettings` in `src/app/vault/settings.ts`.

| Column | What the app does with it today |
| --- | --- |
| `user_id` | The signed-in account. |
| `activation_delay_days` | Saved integer from 1 to 365. Not enforced. |
| `email_frequency_days` | Saved integer from 1 to 30. Not enforced. |
| `status` | `active`, `pending_transfer`, or `transferred`. Insert defaults to `active`. No application code changes it. |
| `transfer_to_beneficiary_id` | Saved only when that beneficiary belongs to the same user. Does not grant access. |
| `last_active_at` | Defaults to the insert time. Sign-in, uploads, and saving settings do not update it. |
| `updated_at` | Set when settings are saved. |

Beneficiary access that exists today is the single-use invite flow, `accept_beneficiary_invite`, which inserts a row in `vault_access_grants`. Release settings do not write that table.

Outbound email that exists today is Resend, used only for beneficiary invitations in `src/app/api/beneficiaries/invite/route.ts`. There is no check-in template. `vercel.json` has no cron.

## Job to build later

Run one daily worker with a server credential. It must be idempotent. Do not call it from the browser, and do not put the master encryption key in the email.

1. Define activity as a sign-in or an explicit check-in, and set `last_active_at` in both cases. The job cannot trust `last_active_at` until those writes exist, because the column currently stays at insert time.
2. When `status` is `active` and the time since `last_active_at` is at least `email_frequency_days`, send one check-in email to the account address through Resend. Store `last_checkin_sent_at` (new column) so a rerun the same day does not send again.
3. The email contains a single-use check-in link. Opening it sets `last_active_at` to now and leaves `status` as `active`.
4. When silence has lasted `email_frequency_days` plus `activation_delay_days`, set `status` to `pending_transfer` and email the owner that a grace period has started. A check-in during grace sets `status` back to `active`.
5. When grace ends with no check-in, set `status` to `transferred` and grant access only if `transfer_to_beneficiary_id` still belongs to the owner and that beneficiary already has a linked user. Reuse `vault_access_grants`. Write an `activity_log` row for the grant. The email must not include file keys or the master key.
6. If no beneficiary is selected, or the beneficiary has not accepted an invite, do not release the vault. Record that the job stopped, and notify the owner. Do not pick a different recipient.

Releasing access is an authorization change. It does not re-encrypt files. The server can still decrypt, because file and password encryption is server-side.

## Left out of this note on purpose

This document does not add a route, a cron entry, or an email send. Scheduler hosting, key rotation, and pricing are separate decisions.
