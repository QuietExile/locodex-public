LOCODEX PUBLIC EDITION — 4.0 BETA 1.2
Intended for a small, invited group of testers.
Source baseline: Public 4.0 Alpha 3.3 (Rail Roster update).

RELEASE OBJECTIVE
Feature freeze: concentrate on stability, data integrity, compatibility and genuine workflow
problems. Existing image-first field/desktop UI, photo/video, GPS, rail equipment roster,
consists, backups, safe reconciliation, account binding and media-integrity tools remain.
No community account, central catalog, telemetry or automatic submission of diagnostics.

BETA 1.2 DASHBOARD UPDATE
- Home shows at most eight non-deleted sightings, sorted newest-first by recorded date/time,
  independent of the sort order on other screens. No date cutoff or additional navigation.
- Home uses four columns on normal desktop widths (over 980 CSS pixels), two in narrow desktop
  windows and one in mobile field mode. The Sightings and Roster grids are unchanged.
- Beta 1.1 sync engine, account configuration and user data remain unchanged.

BETA 1.1 SYNC CORRECTION
- Fixed a reproducible update-notification loop caused by different record ordering on two
  devices. Identical databases no longer create a new cloud revision or backup.
- Real changes, deletions, consist/media sequence changes, and repaired media references
  still write to the cloud. Downloads and no-change syncs update local state only.
- Sync details now distinguish an updated cloud database from an unchanged cloud database.
- Upgrade BOTH devices before running another sync. No data migration, OAuth changes,
  renaming or clearing browser/Drive data is needed.

WHAT IS NEW (FROM BETA 1)
- App label and installable website label: 4.0 Beta 1.2.
- Sync > Beta testing & help: quick-start guide, testing checklist, privacy explanation,
  and a locally generated, reviewable diagnostics report.
- Diagnostics contain a release identifier, browser/platform family and major version,
  layout, connectivity, generic sync status, collection counts and capabilities. They do not
  include raw errors, credentials, identity, raw records, coordinates, filenames, media,
  record identifiers or Drive IDs. Users choose whether to share the file.
- PNG versions of the existing LocoDex icon for broader home-screen compatibility.
- Updated offline cache includes the guide and beta support code.

WHAT IS NOT CHANGED (IMPORTANT)
The public browser IndexedDB database remains LocoDexPublicAlpha. The Google Drive
folder remains "LocoDex Public Alpha", with LocoDex_Database.json, Photographs, Videos and
Backups. The existing public OAuth client configuration, account binding, sync engine,
record formats and backup format remain unchanged. Both the personal edition and its
Drive folder are distinct. Do NOT rename the existing public folder or change the OAuth
client ID merely to change the version label. Existing public Alpha users must upgrade
both devices at the same URL before edits/sync. Do not clear browser storage.

DEPLOYMENT (REPOSITORY OWNER)
1. Before the upgrade, export an emergency local backup, metadata backup and, when
   practical, a complete portable backup. Keep independent camera originals. Confirm no
   sync or edit is in progress. Preserve an Alpha 3.3 copy/commit for recovery.
2. Extract this ZIP and replace the app files in the ROOT of the existing public repository
   quietexile/locodex-public. Keep the existing public Pages URL and client ID. The archive
   includes index.html, drive.js, config.js, beta.js, sw.js, manifest.json, icon.svg, two
   PNG icons and guide.html. README and BETA_OWNER_CHECKLIST.txt are documentation.
   Do not deploy this over your personal app.
3. Wait for GitHub Pages deployment; open
   https://quietexile.github.io/locodex-public/
   and confirm the header reads 4.0 Beta 1.2. Use a hard reload if needed; do NOT clear site
   data to update. Verify both devices show the same version and existing collection.
4. Check Google Auth Platform > Audience in the project associated with the public client ID.
   For a controlled OAuth test, use External / Testing and add invited testers' Google
   account addresses if required by that configuration. Do not switch your personal
   OAuth project. Verify the authorized JavaScript origin is https://quietexile.github.io
   (origin only) for the public web client. Drive API must remain enabled. Google test user
   authorization can require periodic re-consent. See the owner checklist.
5. Before sending invitations broadly, test using a genuinely independent Google account
   and a clean regular browser profile. Confirm an empty collection and its own new
   LocoDex Public Alpha Drive folder; a second profile/device signed into that same
   account should see the test records, never Dave's. Verify that attempting another
   account in a linked browser profile is blocked. Do not share Dave's backups.
6. Give each tester the website link plus the short invitation in the checklist. They do
   not need a ZIP, GitHub account, custom Google Cloud project, or access to your Drive.
   The public site itself is not access-controlled; OAuth Testing limits cloud access,
   not local-only access to the public web page.
7. Start with 3–5 people, including at least one iPhone/iPad user if available. Collect
   feedback directly. Do not commit testers' backups, emails, or private diagnostic data
   to a public repository.

LIMITATIONS
Development preview. No central account system, no guaranteed background sync, no
automatic remote backups beyond the app's existing Drive synchronization, no promise
of support for every browser/media codec. Drive authorization and storage are governed
by Google. Browser storage can be cleared or evicted. Larger original-media exports
can exceed memory, so keep camera originals and a metadata-only backup. Drive's master
version checks are not an atomic compare-and-swap: edit/sync one device at a time.
A missing media reference can indicate an inaccessible file, not necessarily deletion.
The existing public Alpha recovery instructions and restrictions remain applicable.
The inline app code includes only the targeted Beta 1.2 dashboard changes relative to Beta 1.1.
The config.js and drive.js files are unchanged from Beta 1.1. Dashboard rendering tests with
synthetic collections verify eight newest sightings, unchanged full Sightings page, no date cutoff,
and preserved data order. Source syntax,
cache assets, reproduced and corrected the no-change notification loop, and simulated two-device record/media reconciliation, separate-account
collections, account binding and diagnostic privacy/download tests passed. These tests
used synthetic storage, simulated Drive and DOM placeholders. A local browser executable
was unavailable; actual rendering, install/offline behavior, tester Google sign-in,
cross-device operation and camera/video behavior must be verified after deployment. This package is not automatically published or distributed.
