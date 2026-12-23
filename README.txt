LOCODEX PUBLIC 4.0 BETA 1 — INSTALLATION AND FIRST-RUN GUIDE
Release candidate for device testing • December 23, 2026

BASELINE
Built from the validated LocoDex Public 4.0 Alpha 3.3 source.
This is an in-place upgrade of quietexile/locodex-public, NOT a new GitHub
repository or a replacement for the personal edition.

WHAT IS NEW
- A three-step welcome guide for new browser/device profiles: install (optional),
  connect your own Google Drive (optional), and sync explicitly when ready.
- Recognizes previously saved collections (including empty/deleted-only
  collections), prior linked accounts, synchronization state and preferences.
  Existing users are not automatically shown the guide. Closing or skipping
  the guide remembers that choice locally; Sync > Setup & installation can
  reopen it at any time.
- Android/Chrome and supported desktop browsers can offer the browser's native
  install button. iPhone/iPad and browsers without the install event use
  device-specific instructions. Installation always requires user confirmation.
  Users can continue in a browser; install before capturing or connecting if
  you plan to use the installed app. Some browsers/installations use separate
  local storage; use Drive sync or a verified backup when switching.
- Full Offline / Storage Saver selection before the first transfer; no preference
  changes are made unless the user explicitly changes the setting.
- The first sync uses the same existing account checks and merge engine.
  Errors, conflicts and missing originals are not presented as successful sync.
- Updated manifest name (LocoDex) and PNG app icons, including Apple touch icon.
  An existing installed app may ask permission to update its displayed name.
  Manifest ID, scope and start URL remain unchanged.
- Updated public about.html for the beta. Existing privacy.html, terms.html and
  locodex-logo.png are not replaced; keep them available, as well as the separate
  root GitHub Pages ownership verification file.

PRESERVATION
drive.js and config.js are byte-for-byte unchanged from Alpha 3.3.
The existing IndexedDB database (LocoDexPublicAlpha), account bindings,
Google OAuth client ID, drive.file permissions, cloud directory
(LocoDex Public Alpha), database file, record schemas, media references,
deletion markers, backup, integrity and sync behavior remain unchanged.
The guide uses a device/browser-local dismissal marker only; its opening or
dismissal does not modify any collection or call Drive. The cache name is
updated so the service worker can install the new application files. Do not
rename the Drive directory or clear browser storage.

DEPLOYMENT
1. Before updating, complete a sync if possible and verify the latest PC
   collection. Export a metadata-only backup and, if practical, a portable
   backup from Alpha 3.3. Keep separate original photos and videos.
2. Close extra LocoDex Public tabs/installed windows on PC and phone.
3. Extract this ZIP. In the existing quietexile/locodex-public repository,
   upload ALL application files in the ZIP together at the same root as
   index.html. Commit in one update. README.txt can also be uploaded.
   Preserve existing pages not included in this ZIP (privacy.html, terms.html,
   locodex-logo.png). Do not upload a surrounding folder.
4. Wait for GitHub Pages to deploy. Open the same PC URL using the same
   browser profile. Refresh until the header displays 4.0 Beta 1. On the phone,
   close/reopen the installed app or refresh the original browser URL as needed.
   Do NOT uninstall the app, switch profiles, or clear site data.
5. Confirm the existing collection and media are visible before syncing. If
   data looks missing, stop and investigate; do not overwrite the Drive file
   or revert your collection. Upgrade both devices before making edits.
6. A new, empty browser profile may auto-show the guide; your established
   devices should not. Open Sync > Setup & installation > Open setup guide
   to test it on an existing device. Do not choose another Google account on
   an established profile. To test a new first-time user, use a NEW regular
   browser profile or independent device with a separate authorized account.

DEVICE TEST CHECKLIST
Existing PC and phone:
[ ] Both display 4.0 Beta 1 on the original site.
[ ] Existing roster, sightings, photos, and videos are intact; no first-run
    popup or unexpected change in sync status on an established profile.
[ ] Existing Drive account binding, backup/media integrity, and storage
    preferences remain functional. Sync shows Setup & installation.
[ ] Reopen setup guide; close it; reload and ensure it stays closed.
[ ] Create/edit a sighting on phone, take a photo and sync; receive on PC.
[ ] Modify metadata / add an image on PC and sync; receive on phone.
[ ] Open and view full-screen media; test playback and existing recovery.
New separate browser profile / separate authorized account:
[ ] First-run guide appears automatically on an empty device.
[ ] Install button appears where browser permits; otherwise correct instructions.
[ ] Dismiss/skip, reload; guide stays dismissed; reopen under Sync.
[ ] Use without Drive, create and export a local sighting (no cloud requirement).
[ ] Reopen guide and connect Google only when requested. Cancel/retry sign-in.
[ ] First sync only when explicitly requested; same account on second device
    retrieves its own data, not someone else's.
[ ] Test Storage Saver / Full Offline and reconnect if token expires.
[ ] If available, test Safari on iPhone/iPad (install steps and first sync).
[ ] Confirm the public About and Privacy pages still open normally online.

VALIDATED LOCALLY
- JavaScript syntax, HTML ID uniqueness, version/cache asset references,
  icon dimensions, manifest identity, and original drive.js/config.js equality.
- Automated VM/UI-state tests: fresh device, existing/deleted/bound profile,
  skip/reopen/reload, Android/iOS/desktop instructions, simulated installation
  acceptance and cancellation, offline, connection retry, storage preference,
  missing/failed/conflicting sync states, and explicit sync.
- Integration tests run the actual unchanged drive.js against a simulated
  Drive/Google authorization: create database on first sync, upload original
  image, second-profile thumbnail-only and full-original retrieval, existing
  collection retention, different-account protection, cross-device changes,
  and conflicting edits with no cloud overwrite.

LIMITATIONS
No live Google account was accessed for these tests. Native installation,
real browser rendering, camera/video and real Drive sync must still be tested
on your devices. The browser decides when a native install prompt is available;
iOS generally requires the user to install via the browser menu. This is a
release candidate, not a claim of completed Google branding verification.
