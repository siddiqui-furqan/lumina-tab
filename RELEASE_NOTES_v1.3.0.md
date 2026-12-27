# Lumina Tab v1.3.0

A major refinement to Lumina Tab’s visual experience, wallpaper and clock engines, Apps & Widgets picker, data safety, and unpacked extension update workflow.

## What’s New

### Adaptive Clock & Depth Engine
- **Wallpaper-aware adaptive clock colours** (`js/clock-contrast.js`) derive harmonious multi-stop gradients, subtle glow, and date tints tuned to the luminance behind the clock — cached for zero per-frame video overhead.
- **Unified Wallpaper Catalog** (`js/wallpaper-catalog.js`) establishes honest Depth vs Normal capability metadata and reviewed visual presets across all 38 built-in wallpapers.
- **Consistent Depth / Normal switching** eliminates foreground ghosting in Normal mode, reads active video dimensions accurately, and disables unsupported controls with clear explanations.

### Unified Wallpaper Editor & Library
- Customize any built-in or uploaded wallpaper in place with live preview, clock style/position/size/readability controls, Depth strength, single-row adaptive/custom swatches, and safe **Reset to wallpaper default**.
- Preserves the complete wallpaper collection: **16 Gaming MP4 loops**, **10 Work 4K photos**, **8 Lumina Horizon scenes**, and **4 legacy scenes**, along with all thumbnails, cut-outs, metadata, and attribution documents.

### Apps, Widgets & Dock
- **Category-based Apps picker**: removes legacy Chill/Work recommendation headings in favor of dynamic **`Adding Apps to [Mode]`** headings and unified categories (*All*, *Entertainment*, *Productivity*, *Gaming*, *AI*, *Social*, *Other*).
- **`+ Custom app` header shortcut** scrolls smoothly to the Add a link form and focuses the URL input.
- Dock `+` control accurately reads **Add Apps & Widgets**.
- **Non-destructive custom icon fitting** preserves untouched originals (`iconorig:<id>`) separately from display transforms with safe padding detection.
- **Safe widget preset workflow** previews presets, asks for explicit confirmation before replacing existing widgets, supports additive **Add to current**, and provides one-click **Undo**.
- Refined **Settings → Widgets** hierarchy distinguishing active summary, **Built-in presets**, **Saved presets**, and individual widgets.

### Modes, Settings & Visual Polish
- Removed the artificial 5-mode limit; top-bar mode strip scales cleanly with horizontal scrolling.
- Long supplementary Settings descriptions tuck into accessible `ⓘ` popovers (`Escape`, focus, outside click, and touch support).
- Fixed outer selection-ring clipping in the wallpaper grid and clock colour row, aligned all 9 clock swatches onto one row, and removed permanent decorative `::after` dots.

### Opt-In Unpacked Folder Updater
- Hardened, opt-in **one-click folder updater** (`js/updater.js`) using Chrome’s File System Access API (`lumina-updater` v2 IndexedDB handle & backup storage).
- Verifies release provenance (`siddiqui-furqan/lumina-tab`), SHA-256 digests when published (honestly marking unverified when absent), strict archive allowlisting (including `.wasm`), Windows reserved filenames, manifest identity/version matching, and `.git` checkout refusal.
- Backs up overwritten files, tracks a recovery journal (`upd:journal`), writes `manifest.json` last, rolls back automatically on write failures, detects interrupted updates on startup, and guides users cleanly to reload in `chrome://extensions`.

### Documentation & Notices
- Rebuilt `README.md` with fresh v1.3.0 showcase screenshots captured directly from the extension.
- Added `THIRD_PARTY_NOTICES.md` and preserved upstream BetterTab MIT notices alongside Lumina Tab’s independent copyright notice in `LICENSE`.
- Updated release packaging workflow to include all required licence/attribution files and attach a SHA-256 checksum alongside the release ZIP.

## Upgrading

- **Already on v1.2.0?** Extract `Lumina-Tab-v1.3.0.zip` over your existing folder and click **Reload** in `chrome://extensions`. Your settings, modes, widgets, notes, custom icons, and wallpapers stay intact in Chrome storage.
- Verify the download against the attached `Lumina-Tab-v1.3.0.zip.sha256` checksum if desired.

## Notes

- Third-party asset licences and items with unverified redistribution rights (Gaming MP4s, Lumina Horizon images, legacy scenes, and bundled font OFL texts) are documented transparently in `THIRD_PARTY_NOTICES.md`.
