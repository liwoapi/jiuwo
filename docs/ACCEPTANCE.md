# JIUWO / 酒窝 — Acceptance & Traceability

This is the release checklist. A feature is not considered complete merely because an icon or entry point exists. Each item must be exercised on a mobile browser and its persistence checked after refresh.

## Product boundaries
- This repository and Render service are JIUWO only. Never change the separate 梨涡合集站 / API collection project.
- Preserve `backup/pre-rebuild-20261217` as a recovery point. Do not remove it.
- Production URL remains on the current stable release until this branch passes acceptance. Do not ship an unverified prototype.
- The reference videos guide OS layout and interaction only. The actual feature set follows this checklist and the user's written requirements.

## A. Phone OS and navigation
- [ ] Full-height phone shell with responsive mobile viewport and safe-area handling.
- [ ] Status bar, lock screen, unlock gestures, quick settings/control center, notification shade.
- [ ] Recent-app switcher with real navigation back into each app.
- [ ] Split-screen runs two functional app surfaces, adjustable ratio, swap, close; not static screenshots.
- [ ] Back/home/recent system navigation and touch gestures work without blocking normal controls.
- [ ] Notifications show sender, preview and time; opening a notification routes to its target and marks it read.
- [ ] Web Push subscription and server-side push delivery are separately configured; foreground in-app notifications are not represented as background push.

## B. Home screen, pages, widgets and apps
- [ ] Desktop pages can be added, removed, reordered, and persist across reloads.
- [ ] Multiple widgets per page, including multiple photo widgets on every page; widgets can be added, removed, reordered, resized and moved between pages.
- [ ] Wallpaper remains clear; blur is limited to translucent cards/surfaces.
- [ ] App icons are compact, customizable (name/icon/size/grid density), movable, and dock is customizable.
- [ ] App drawer and home screen share one app registry; no duplicate settings or app entries.
- [ ] App store supports install/uninstall and app launch; system apps are protected.
- [ ] Rich app catalog includes chat, contacts, phone handoff, social, characters, gallery, camera, music, files, browser, notes, weather, calendar, clock, calculator, translation, downloads, wallet, shopping/market, app store, games, story workshop, settings.

## C. Character studio and AI
- [ ] Create/edit/delete/import/export individual characters; importing one character never overwrites another.
- [ ] Support PNG character cards and common character-card JSON formats with safe parsing and a preview before import.
- [ ] Character-specific mainline chat and private chat are isolated by default; optional explicit sharing.
- [ ] Each character has independent preferences/quirks, world tree, lorebook, memories, relationships and social settings.
- [ ] Lorebook keyword activation, priority and character bindings are respected in model context.
- [ ] Long-term memory can be created, edited, locked, searched and deleted independently of chat transcript.
- [ ] AI can initiate messages under user-configurable schedule/quiet hours/limits; this requires a background scheduler for messages while the site is closed.
- [ ] Chat supports Mandarin, Cantonese and other languages; original-only, translation-only and original-plus-translation display modes.
- [ ] Model routing supports multiple providers, per-task models, connection tests and secure key handling.
- [ ] Voice input/output and actual voice-call capabilities are clearly distinguished; browser speech APIs are optional device features, not a full voice-call backend.

## D. WeChat/social
- [ ] Local AI conversations and account-backed online conversations are clearly separated.
- [ ] Contacts, direct chats, group chats, message history, attachments, voice messages, read state and real-time updates.
- [ ] Online group membership/invitations are validated against the authenticated user; RLS prevents cross-account access.
- [ ] Moments feed supports public/private visibility, edit/delete, likes, comments, character authorship and per-character permissions.
- [ ] Circles, social relationships and character-to-character interaction are persisted.
- [ ] Online public posts need explicit public-read policies; private content must remain owner-only.

## E. Other applications
- [ ] Gallery, camera, music and file manager use durable local media storage and correct object URLs.
- [ ] Browser is a safe external navigation/search handoff, not an unrestricted embedded browser.
- [ ] Notes, calendar, clock/timer, calculator, weather and translation work and persist appropriate settings/data.
- [ ] Wallet and market/cart/order state are usable local simulations unless real payment/merchant integrations are explicitly configured.
- [ ] Phone app hands off to the device dialer; browser cannot silently place calls.

## F. Games
- [ ] Local games have complete rules, valid moves, win/draw conditions, restart and persistent saves where appropriate.
- [ ] Party/social deduction games include host flow, roles, rounds, voting and AI participant behavior.
- [ ] Card/board games (UNO, 斗地主, 麻将, 象棋 etc.) must be playable, not only listed in a catalog.
- [ ] Cross-device multiplayer requires authenticated rooms, real-time events, reconnect handling and server-side validation.
- [ ] Roleplay/story/management games must have state progression and save/load, not placeholder buttons.

## G. Data, cloud and privacy
- [ ] Local-first use works without account login.
- [ ] Cloud sync is opt-in and disabled by default; account deletion/sign-out and consent state are respected.
- [ ] Full export/import includes JSON state and all media blobs, with validation, preview, backup-before-restore and rollback.
- [ ] Cloud backup includes media, app installation state, desktop layout, role data, messages, worlds/lore/memories, social, game saves and settings.
- [ ] Multi-device conflict strategy is explicit; last-write-wins must not silently overwrite newer data.
- [ ] API keys are excluded from exports/cloud backups by default and are never exposed in public database rows.
- [ ] RLS and Storage policies are verified for every exposed table/bucket; no public read access to private data.

## H. Release verification
- [ ] JavaScript module syntax and all referenced DOM IDs are checked.
- [ ] Every data-action handler has a corresponding rendered control and valid state transition.
- [ ] No uncaught console errors during core flows.
- [ ] Mobile viewport interaction tested: scrolling, touch, forms, keyboard, media permissions and navigation.
- [ ] Reload persistence verified for each local feature.
- [ ] Authenticated cloud flows tested with two accounts, including denial of cross-account reads/writes.
- [ ] Storage uploads/downloads and backup restore tested with actual media.
- [ ] Deployment status and live URL smoke test pass before replacing production.

## Current known implementation limits (must not be misrepresented)
- Static browser speech recognition/synthesis is not a full voice-call system.
- Browser dialer handoff is not an in-browser telephone service.
- A local AI group chat is not cross-device multiplayer.
- Web Push after the browser is closed requires user permission, a stored push subscription and a trusted server-side sender.
- Weather and translation require network/API access.
- Cloud backups currently need a tested conflict/version policy before they can be called reliable multi-device sync.
- Public moments and social discovery require a deliberate publication policy; owner-only RLS is not sufficient for public feeds.
