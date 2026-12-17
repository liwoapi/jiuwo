# JIUWO Persona profiles and consent

Persona is a separate user-identity layer, not a character profile. Each profile stores its own display name, preferred form of address, introduction, preferences, boundaries, pronouns and voice/tone notes.

## Consent model
- A character receives no Persona data by default.
- Each character has an independent consent toggle.
- When consent is enabled, only the explicitly selected fields are added to that character's system prompt.
- Main and private role chats may bind different Persona profiles.
- Story sessions snapshot a Persona ID, display name and approved profile summary at creation time.
- Group, test and temporary story sessions can bind a Persona independently.

## Audit and versioning
- Each actual Persona prompt read records the Persona, character, chat kind, selected fields and timestamp.
- The access log is capped to the most recent 300 records.
- Editing a Persona creates a version snapshot.
- The history view supports field-by-field comparison and restore.
- Deleting a profile clears role bindings to that profile; saved story-session snapshots remain intact.

## Backup
Persona profiles, active profile ID, character consent and field permissions, bindings, access logs, version history and story-session Persona snapshots are included in the full JIUWO state backup. Older backups are migrated to a default Persona with all character access disabled.
