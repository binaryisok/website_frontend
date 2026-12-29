# Privacy and retention decisions (owner-approved 29 Dec 2026)

These are product decisions, not proposals. Implement them as specified.

## 1. Retention: 90 days

- Every stored artefact derived from a user session is deleted 90 days after it was created unless the user deletes it sooner: exam scripts and their page images, OCR text, transcripts of voice sessions, TTS audio, generated PDFs, uploaded documents and their embeddings, and chat attachments.
- Chat messages themselves are user content, not derived artefacts; they stay until the user deletes the conversation or the account.
- Implementation: a retention job that runs daily, deletes by `created_at < now() - interval '90 days'`, and records what it deleted in an audit row (count by type, no content). Object storage deletion must be idempotent.
- The retention window is a single configuration value (`RETENTION_DAYS`, default 90), not a constant scattered through code.
- Tests: a row older than 90 days is deleted and a row newer is kept; the job is safe to run twice; a storage delete that fails is retried and does not block the rest.

## 2. Age: 18+ only

- Registration requires an explicit 18-or-over attestation. Fail closed: with no attestation, registration is refused. This applies to the web form, the API route and the Android client.
- Record the attestation with a timestamp and the client surface it came from (`web`, `android`), in a column that is written once and never updated.
- The copy shown to the user must be honest about what is stored: their questions, their uploaded scripts, voice audio, and generated documents are stored to run the service, are kept for 90 days if they are derived artefacts, and can be deleted by them at any time.
- No parental-consent flow. There are no minors on the platform, so do not build one.
- Tests: registration without attestation is rejected 422; with attestation it succeeds and the timestamp is stored; the Android client cannot register without it.

## 3. Deletion: soft delete, 30-day grace, then hard delete

- A user can request deletion from web and Android. That immediately marks the account `pending_deletion` with `deletion_requested_at`, signs out all sessions, and blocks sign-in with a clear message that the account is scheduled for deletion and can be restored until a stated date.
- The user can undo inside 30 days: restore clears the flag and lets them sign in again. Send nothing outside the app; show the restore action on the blocked sign-in screen.
- After 30 days a job performs a hard delete: the account row and every owned row are removed by cascade or explicit deletion, object storage keys are deleted, and an audit row records that a deletion completed with the date and the number of rows and objects removed, and no content.
- Data export stays available until the hard delete runs.
- Tests: request sets the state and blocks sign-in; restore inside the window works and clears the flag; the purge job deletes the account, its conversations, scripts, documents, PDFs and stored objects, and is safe to run twice; a purge attempted before 30 days does nothing.
