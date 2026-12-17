# JIUWO / 酒窝

JIUWO is a local-first, browser-based virtual phone workspace. It is designed to open directly in a mobile browser and does not require installing a native app.

## Run
The current app is a static web application. Serve the repository root over HTTPS (or localhost) so camera, microphone, service worker and notification APIs can request browser permissions.

## Architecture
- `index.html`: phone shell and system-level overlays.
- `app.css`: responsive phone OS, home pages, widgets, app surfaces and overlays.
- `app.js`: local app state, IndexedDB media, role/chat/game modules, API adapters and optional Supabase cloud features.
- `sw.js`: offline shell caching and notification display/click routing.
- `manifest.webmanifest`: installable web-app metadata.
- `docs/ACCEPTANCE.md`: feature acceptance checklist and known external dependencies.

## Data and privacy
- Local mode works without signing in. Main state is stored in browser local storage and media in IndexedDB.
- Supabase account and cloud backup are optional. Cloud sync defaults to off and requires explicit opt-in.
- The frontend uses only a Supabase publishable key. Never place a service-role key in the browser.
- Model API keys are stored locally and are excluded from cloud backup exports.
- The `jiuwo-user-media` storage bucket is private. Database tables and Storage objects are protected by row-level security policies.

## Important boundaries
- A web page can hand off a phone call to the device dialer; it cannot provide silent cellular calling.
- Speech recognition and speech synthesis depend on browser/device support and are not a full voice-call service.
- Local group play is not cross-device multiplayer. Online chat is account-backed and uses Supabase Realtime.
- Notifications while the page is open are distinct from push notifications while closed. Closed-page push requires a subscribed device and a trusted push sender.
- Market and wallet flows are local simulations; no merchant checkout or payment processor is connected.
- Weather and translation require network/API access.
- Review `docs/ACCEPTANCE.md` before calling any build release-ready.

## Recovery
The original code is preserved on `backup/pre-rebuild-20261217`. The current rebuild is developed on `rebuild/jiuwo-complete-2026-12-17`; do not replace the stable production branch until the acceptance checklist passes.
