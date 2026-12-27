---
name: extension-qa-performance
description: MV3 security/CSP compliance, Node automated testing, real Chromium extension screenshot verification, and performance checks for Lumina Tab.
---

# Chrome Extension QA & Performance Skill

## Commands
- Run all unit & invariant tests: `node --test tests/*.test.mjs`
- Strict ES module syntax check runs inside `tests/v12-major-update.test.mjs`.

## MV3 & CSP Rules
- No inline `<script>`, inline `on*` handlers, `eval()`, `new Function()`, or `DOMParser` on remote HTML.
- Sandboxed HTML wallpapers must keep `sandbox="allow-scripts"` with NO `allow-same-origin`.
- External SVGs must pass `sanitizeSvg()` before `blob:` decoding.
- Check `manifest.json` stays `manifest_version: 3` and keep version numbers untouched unless explicitly approved.

## Real Chrome Verification
- Launch Playwright bundled Chromium with `--headless=new --disable-extensions-except=<repo> --load-extension=<repo>`. (Branded Chrome 137+ blocks `--load-extension`.)
- Check zero `pageerror` and zero `console.error` events.
- Test key workflows visually: Regular / Work / Gaming modes, Depth vs Normal switching, Automatic vs Manual clock color, Unified Wallpaper Editor, Icon Fitting panel, Widget Preset safety preview + cancel + add + undo, and narrow viewport layout.
- Clearly distinguish automated Node tests from real Chromium MV3 testing in reports.
- Verify update UI honestly distinguishes unpacked GitHub ZIP installs and opt-in folder updates from auto-updating Chrome Web Store extensions — never claim silent background updates or automatic reload without user action.

## Folder Updater Security & QA Checklist (`js/updater.js`)
- Store `FileSystemDirectoryHandle` only in IndexedDB (`lumina-updater` v2); never rely on raw string paths.
- Invoke `showDirectoryPicker({ mode: 'readwrite' })` strictly from a direct user gesture.
- Refuse `.git` repositories, missing/invalid `manifest.json`, wrong `name`/`manifest_version`, and version mismatches.
- Strictly verify `isReleaseZip()` provenance and SHA-256 digest when published (explicitly surface unverified status if GitHub omits a digest).
- Reject path traversal (`..`, absolute, backslash, drive letter), case-insensitive duplicate paths, nested `manifest.json`, disallowed extensions, and oversized archives before modifying disk.
- Snapshot overwritten files in IndexedDB `backups`, persist `upd:journal`, write `manifest.json` last, support cancellation only before disk writes start, and verify automatic rollback + startup interrupted-journal recovery on a disposable folder (never the live repo).
- Maintain a strict allowlist of runtime file types (including `.wasm` for `vendor/ort/`) and allowed top-level entries (`js/`, `assets/`, `vendor/` + approved root files). Reject Windows reserved device names (`CON`, `NUL`, etc.) and trailing spaces/dots.
- Ensure release packaging preserves `ATTRIBUTIONS.md` / `NOTICE.txt` / `LICENSE` notices and never bundles unrelated dev artifacts (`.agents/`, `tests/`, `.github/`).
