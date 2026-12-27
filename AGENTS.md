# Lumina Tab — Engineering Standards & AI Agent Instructions

This file is the **single authoritative engineering standard** for all AI agents and contributors working in the Lumina Tab Chrome MV3 extension repository.

## Specialized Project Skills
Read the relevant skill before working in its domain:
- [Wallpaper & Clock Engine](.agents/skills/wallpaper-clock-engine/SKILL.md) — capability declarations, depth layering, video/animated/HTML rendering, adaptive contrast.
- [Lumina Design System & UI/UX](.agents/skills/lumina-design-system/SKILL.md) — glass surface tokens, form controls, scrollbars, popovers, dialogs, accessibility.
- [Storage, Profiles & Migration Safety](.agents/skills/storage-profiles-migrations/SKILL.md) — profile/shared isolation, IndexedDB, backup/restore, idempotent migrations.
- [Chrome Extension QA & Performance](.agents/skills/extension-qa-performance/SKILL.md) — MV3 compliance, Node tests, real Chromium MV3 verification, memory/CPU budgets.

## Non-Negotiable Rules

### 1. Visual Consistency
- Reuse shared CSS custom properties in `styles.css` (`:root`) and `engine.css`.
- Never introduce raw browser-native `<select>`, unstyled checkboxes/radios, or mismatched scrollbars in extension UI. Use `createGlassSelect()`, `.lum-check`, `.s-seg`, `.toggle`, and `--scrollbar-thumb` / `--scrollbar-track`.
- Preserve Lumina Tab's frosted glass aesthetic, Oswald clock typography, and Inter UI typography.

### 2. Data-Loss Prevention
- **Never** silently overwrite user widgets, apps, notes, wallpapers, or profiles.
- Any destructive replacement (widget presets, deleting wallpapers/collections, restoring backups, resets) **must** show an explicit confirmation with Cancel as the safe default focus, and offer non-destructive alternatives (additive append, undo snapshot) where technically compatible.
- `boot()` must **never** replace corrupted or unreadable existing state with `freshState()`.
- Custom icon uploads must preserve the untouched original asset (`iconorig:<id>`) separately from display transforms (`app.iconFit`).

### 3. Wallpaper & Clock Capability Honesty
- `js/wallpaper-catalog.js` is the single source of truth for built-in wallpaper metadata, capabilities, and reviewed visual presets. Do not duplicate built-in wallpaper definitions inside `js/app.js`.
- **Never** claim or imply Depth Clock support on wallpapers without an actual foreground/mask cutout (`video`, `animated`, `html`, or static photos without `fg`/`mask`).
- Unsupported controls must be visibly disabled with a concise explanation string (`capabilities.depthReason`).
- Every new control must meaningfully drive the rendering engine.

### 4. Profile & Storage Isolation
- Respect `state.settings.splitModes`: shared mode reads/writes `state.shared`; separate mode isolates per-profile data on `state.profiles[]` and `state.modeSettings[profileId]`.
- Keep wallpaper & clock overrides scoped cleanly in `profile.wallClocks[wallpaperId]`.
- Keep backup/restore (`js/backup.js`) excluding tokens/secrets/transient caches while preserving all user assets (`icon:*`, `iconorig:*`, IndexedDB wallpapers, presets, framing, metadata).

### 5. Performance-Conscious Rendering
- Never run per-frame canvas analysis, brightness sampling, or DOM layout thrashing on video/animated wallpapers.
- Cache luminance/contrast results in `ContrastCache` keyed by quantized wallpaper + clock geometry.
- Pause hidden video playback and slideshow timers when `document.hidden` is true.
- Revoke temporary `blob:` URLs via `flushPendingRevokes()` and editor cleanup helpers to prevent memory leaks.
- Keep `node` runtime zero-dependency; avoid introducing unnecessary libraries.

### 6. Accessibility & Responsive Design
- Use semantic `<dialog>` opened with `showModal()`, `aria-labelledby`, safe initial focus, and `overscroll-behavior: contain`.
- Maintain visible `:focus-visible` rings (≥3:1 contrast) and ≥4.5:1 text contrast (or adaptive treatment for complex wallpaper backgrounds).
- Respect `prefers-reduced-motion: reduce`.
- Ensure controls work smoothly on both narrow and wide viewports.

### 7. Regression Testing & Verification
- Always run `node --test tests/*.test.mjs` after code changes.
- Add deterministic unit or invariant regression tests in `tests/` for every confirmed bug fix or new pure module.
- For UI, wallpaper, clock, or rendering changes, verify in real Chromium/Chrome MV3 with screenshots and clearly distinguish automated Node tests from real browser verification.
- Never commit, push, tag, publish, or bump version numbers unless explicitly requested.

### 8. Documentation & Migration Safety
- Migrations must be idempotent, guarded by explicit flags (e.g., `v12DefaultsInstalled`), and preserve user customizations and deletions.
- Document schema changes, backup compatibility, and known limitations honestly in the report.

### 9. Apps & Widgets Picker Standards
- Never reintroduce obsolete BetterTab `Chill picks`, `Work picks`, or `Popular apps` headings/categories.
- Keep **App Categories** (`All`, `Entertainment`, `Productivity`, `Gaming`, `AI`, `Social`, `Other` in `js/picker-utils.js`) strictly separate from **Lumina Modes**.
- Keep the picker heading dynamic and contextual to the active mode (`Adding Apps to [Active Mode]`).
- Ensure dock Add controls accurately reflect that both apps and widgets can be added (`Add Apps & Widgets`).

### 10. Modes Without Arbitrary Limits
- Do not impose arbitrary product limits on user-created modes (e.g., a 5-mode cap) without a documented technical reason.
- Keep only sensible malformed-data validation bounds in backup parsing, and ensure top-bar mode UI scales cleanly with many modes.

### 11. Honest Extension Updates & Opt-In Folder Updater Safety
- Respect Chrome's actual extension update model: unpacked installations cannot silently overwrite their own directory without explicit user folder permission and reload.
- Never ship a fake auto-update button that merely downloads a ZIP while claiming the extension updated itself, and never claim Chrome reloaded automatically if the user may still need to click Reload in `chrome://extensions`.
- Trust only the official GitHub Releases source (`siddiqui-furqan/lumina-tab`), parse release notes safely as plain text, and verify asset URLs and SHA-256 digests strictly when published (be explicit and honest when no digest is published).
- Folder updates (`js/updater.js`) must store `FileSystemDirectoryHandle` in IndexedDB (`lumina-updater`), refuse Git checkouts (`.git`), validate `manifest.json` (`name === 'Lumina Tab'`, MV3, matching running version), validate every ZIP entry before touching disk, back up overwritten files, record a recovery journal (`upd:journal`), write `manifest.json` last, and roll back cleanly on write failure. Never delete unrelated user files.

### 12. Settings Descriptions & Contextual Popovers
- Keep concise summaries and essential warnings directly visible in Settings.
- Place long supplementary explanations behind the shared accessible `ⓘ` popover (`info: true` in `js/settings-ui.js`), supporting hover, focus, tap toggle, `Escape`, and outside click without clipping.

### 13. Visual Regression & UI Polish Standard
- A passing syntax check or unit test never proves the UI renders cleanly; every UI change **must** be verified with fresh real Chromium MV3 screenshots at desktop and narrow widths.
- **Clipping & Ring Clearance**: Containers using `overflow-y: auto` or `overflow: hidden` must include internal padding (≥4–6px) so outer selection rings, box-shadows, and `:focus-visible` outlines on the first and last items (swatch rows, wallpaper grids, chip strips) are never clipped.
- **Indicators & Dots**: Never render permanent decorative `::after` dots that look like stuck unread/new-feature badges or wrap orphaned onto a new line. Every badge or indicator must have a clear purpose, dismissal lifecycle, and clean inline alignment.
- **Regression Capture**: When a UI defect is fixed, record the underlying class of mistake in the appropriate skill and add an automated test or screenshot check.

### 14. Ownership, Licensing & Asset Attribution
- Preserve all upstream copyright and licence notices (BetterTab MIT, ONNX Runtime Web MIT, CC BY / CC BY-SA attributions in `assets/wallpapers/work/ATTRIBUTIONS.md`). Never remove upstream notices without legal justification.
- Record author, source URL, and licence for every newly added external image, video, font, or vendored library. Do not assume third-party assets are covered by the root MIT licence.
- Never claim unverified rights or invent copyright holders, contributors, or licence terms.
- Test file-modifying features (like `js/updater.js`) against real disposable directories — never the live working repository — and verify rollback and interrupted-update recovery.
