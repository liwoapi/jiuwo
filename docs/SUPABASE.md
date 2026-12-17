# Supabase infrastructure notes

Project ref: `ttrmgmlpzirozvoefqjs`.

The JIUWO browser client uses the project's publishable key only. No service-role key is shipped to the browser.

## Private backup storage

Bucket: `jiuwo-user-media` (private).
The existing Storage RLS policies restrict SELECT / INSERT / UPDATE / DELETE to the authenticated user's first path segment (`auth.uid()`). Cloud snapshots are saved under:

```
<auth.uid()>/devices/<local-device-id>/backup.json.gz
```

The bucket MIME allowlist was expanded to include `application/json` and `application/gzip`. Its existing 20 MiB per-object cap remains in place. The client compresses full snapshots before upload and rejects files that exceed the cap.

## Explicit opt-in

The `profiles.cloud_sync_enabled` default was changed to `false` in the live project. The browser UI requires account login and a separate explicit opt-in before any cloud upload is attempted. Turning it off disables automatic uploads. Cloud restoration requires a separate user action and confirmation.

Executed database adjustment:

```sql
alter table public.profiles
  alter column cloud_sync_enabled set default false;

update storage.buckets
set allowed_mime_types = array[
  'image/jpeg','image/png','image/webp','image/gif',
  'audio/mpeg','audio/mp4','audio/ogg','audio/wav',
  'application/json','application/gzip'
]
where id = 'jiuwo-user-media';
```

## Safety boundaries

- Supabase Auth persists the signed-in user's session in the browser.
- The browser only uses the publishable key; RLS remains the access boundary.
- API provider secrets are stripped from cloud snapshots and retained only on the current device.
- Cross-device recovery is a versioned full snapshot restore, not CRDT-level simultaneous editing. The user chooses when to restore another device's snapshot.
- External Push delivery, scheduled background role generation, and real-time multiplayer still require separately configured server-side jobs or realtime game-room logic.
