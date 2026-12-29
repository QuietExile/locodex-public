LOCODEX PUBLIC 4.0 RC1 — RELEASE CANDIDATE
December 28, 2026 | In-place update from the tested 4.0 Beta 1

WHAT CHANGED
- Clear first-run installation: Install LocoDex is the primary action when
  supported. Continue in browser instead is a distinct alternative.
  Install before collecting data if you want the standalone app. Open the
  new app icon to complete setup there. Installed apps start directly at
  storage/account setup, with no installation step.
- The initial setup offers a choice between local-only collection and Google
  Drive sync. A Google account is not required for local use. The local-only
  choice explains the risk of losing local browser/app data and how to export
  a portable backup to a different device or storage service. Drive connection
  alone does not back up data: complete a sync, then upload changes as needed.
- The Sync page keeps a backup reminder when Drive is not linked, has not
  completed a verified sync, or is currently disconnected. The existing
  portable, emergency and metadata-only exports remain available.
- Clear device permission guidance: camera, photo/file access, location,
  microphone (where relevant), device keyboard dictation and sharing. Only
  authorize permissions that are needed for the features you use.
- Improved default field text size (17px versus the previous 15px), contrast,
  touch target sizes, and flexible navigation. Text size options are Standard,
  Large and Extra large. Change them during setup or in Sync > Display & setup.
  They are saved only in this browser/app's local preferences and are never
  uploaded. Desktop default is unchanged (15px); controls scale as selected.
  On narrow devices the bottom navigation wraps to keep all seven pages
  accessible. The media viewer toolbar wraps as needed without covering media.
- Keeps Beta 1's universal rail roster, equipment types, linked sightings,
  media-first cards, photo/video shortcuts, and filter options.
- Updated app version and About page. No claim that OAuth branding verification
  has been completed. No new domain, OAuth credential, or external service.

PRESERVATION
drive.js and config.js are byte-for-byte identical to Beta 1. All record
schemas, account checks, data merging, backup and integrity logic, sync and
storage preferences, existing IndexedDB name (LocoDexPublicAlpha), cloud
database filename and cloud folder (LocoDex Public Alpha) remain unchanged.
The legacy folder name is intentional; do not rename it. Manifest identity,
start URL, scope and icons are unchanged. The prior first-run dismissal marker
is retained. A device with existing records, prior sync/account settings, or a
dismissed guide does not automatically start onboarding again. The new text
preference does not alter the database or mark changes for synchronization.
The PWA cache is versioned to load RC1 assets.

DEPLOYMENT (EXISTING PUBLIC GITHUB PAGES REPOSITORY)
1. Before updating, complete a sync if possible and verify the latest PC
   collection. Export a metadata-only backup and, if practical, a portable
   backup from Beta 1; keep separately backed-up original photos and videos.
2. Close extra LocoDex Public windows/tabs on PC and phone.
3. Extract this ZIP. Upload ALL files in the ZIP at the existing root of
   quietexile/locodex-public (where index.html is located), replacing files
   with the same names. Commit them together. display.js is a new file and
   must be included. Do not create a nested folder or new repository.
   Keep the already deployed privacy.html, terms.html and locodex-logo.png.
   Keep the ownership verification file in the separate quietexile.github.io
   repository. Neither repository needs changes to Google configuration.
4. Wait for GitHub Pages deployment. Use the SAME URL and browser/app profile:
   https://quietexile.github.io/locodex-public/
   Refresh/reopen online until the header says 4.0 RC1. On Android close and
   reopen the existing installed app if necessary; allow time for the new
   service worker to activate. Do not uninstall or clear storage/site data.
5. Confirm existing roster/sightings/media and linked account before syncing.
   If something looks missing, stop and investigate rather than overwriting
   Drive or reverting. Update both devices before resuming edits.
6. Existing users can open the guide from Sync > Display & setup > Open setup
   guide. For a true first-time test use an independent browser profile/device
   and an authorized separate Google account. Do not switch accounts in your
   established collection. A new user may use local mode before Google
   verification; access to Drive depends on Google's current OAuth status.

TEST CHECKLIST
Established PC and Pixel/phone:
[ ] Header displays 4.0 RC1; no unexpected welcome dialog.
[ ] Roster categories, sightings, photos and videos all match previous version.
[ ] Linked Google account and storage preference remain intact.
[ ] Change text size to Large/Extra large on phone; ensure it is readable.
[ ] Check all seven navigation tabs, dialogs, capture and search/filter controls.
[ ] Check enlarged full-screen photos/videos (Original, zoom, Close, playback).
[ ] Reload/reopen the app; text setting persists and doesn't mark upload needed.
[ ] PC text preference is independent. Restore Standard if preferred.
[ ] Reopen setup from Sync; installed app skips the installation step.
[ ] Capture a phone sighting, upload, receive on PC. Edit on PC, upload, receive
    on phone. Confirm all media and metadata remain correct.
[ ] Verify portable backup and media integrity as usual.

New user / independent profile:
[ ] Clear distinction between Install LocoDex and Continue in browser instead.
[ ] Android native install if available; opening icon goes to storage setup.
[ ] iPhone Safari instructions: Share > Add to Home Screen; open the new icon.
[ ] Device permission guidance visible; local-only path describes risk and
    off-device portable backup. Local-only mode needs no Google sign-in.
[ ] Create a local sighting and export portable backup; Sync displays reminder.
[ ] Connect your own Google account if available; sync explicitly. Test on
    a second device with same separate account; no data from existing accounts.
[ ] Cancel/retry Google sign-in, disconnect/reconnect; review reminder states.
[ ] Public About, Privacy and Terms pages load normally when online.

VALIDATED IN DEVELOPMENT
- JS syntax, HTML parsing/ID uniqueness, PWA version/cache asset consistency,
  stable manifest and icons; byte equality of synchronization and config.
- Automated UI state tests for fresh/existing profiles, Android installation
  prompt acceptance/cancel, iOS/desktop instructions, installed-app skip,
  local-only and independent display settings, backup disclosure/reminders,
  offline and account/sync retry, conflict and missing-original handling.
- Original Drive integration harness passed with RC1: actual sync code against
  a simulated Google Drive, first sync, upload original media, second profile
  Storage Saver / Full Offline, upgrade retention, different-account protection,
  subsequent changes, and conflict protection with no cloud overwrite.

LIMITATIONS
Real browser rendering, physical installation, camera/GPS/video/keyboard,
and live Google Drive must still be tested on the actual PC and phone.
No live Google account was accessed and no live website was changed. Browser
installation support and permission prompts vary by device and browser.
Keep branding verification in progress independently of the RC1 update.
