---
name: storage-profiles-migrations
description: Rules for chrome.storage.local, IndexedDB wallpapers, profile/shared isolation, idempotent migrations, and ZIP backup/restore integrity.
---

# Storage, Profiles & Migration Safety Skill

## Authoritative Files
- `js/store.js` — `chrome.storage.local` wrapper with quota handling.
- `js/wallstore.js` — IndexedDB `bettertab` v1 (`wallpapers` object store) + retry on closed handle.
- `js/backup.js` — Versioned ZIP v2 export/import with atomic rollback snapshot.
- `js/presets.js` — `describePreset`, `snapshotWidgets`, `restoreWidgetsSnapshot`, additive & replace `applyPreset`.
- `js/app.js` — `normalize()`, `migrate()`, `setSplitModes()`, `stashClock()`, `loadClock()`.

## Required Rules
1. Always guard one-time migrations with explicit persisted boolean flags (e.g., `v12DefaultsInstalled`, `minimalModeMigrated`). Never re-seed items a user intentionally deleted.
2. Never overwrite corrupted existing storage with `freshState()`.
3. Scope every mutation to `setup()` (`state.shared` when `splitModes` is off, active `profile()` when `splitModes` is on) and never leak widgets/apps/presets across profiles.
4. Keep `iconorig:<id>` (original custom uploads) separate from `icon:<id>` (rendered tiles) and delete both only when `!isIconReferenced(id)`.
- Exclude tokens/secrets (`pinterest:*`, `gitlab:*`, `jira:*`, `gacc:*`, `upd:*`, `agenda.data.url`) from backups and preserve connected auth tokens across restore.
- Updater recovery state (`upd:journal`, `upd:lastInstalled`) and IndexedDB (`lumina-updater` v2: `handles`, `backups`) must remain isolated from user `state`, `wallpapers`, and `icon:*`/`iconorig:*` storage. Never clear user storage during update install or rollback.
6. Any destructive widget preset replacement must offer Preview, Cancel (safe default focus), additive `Add to current`, and 1-click Undo recovery snapshot.
7. Do not reintroduce arbitrary user mode limits (such as a 5-mode cap); keep only high malformed-data sanity limits in backup validation.

## Verification Checklist
- [ ] `node --test tests/phase1-hardening.test.mjs tests/v12-major-update.test.mjs` pass.
- [ ] Legacy v1.1.0 and v1.2.0 backup structures restore without data loss.
