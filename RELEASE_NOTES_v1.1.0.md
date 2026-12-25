# Lumina Tab v1.1.0 — Release Notes

**Original Visual Identity, Wallpaper Collections, Automatic Slideshow, Dock Controls & Stability Polish**

## Highlights

### 1. New Default Collection — *Lumina Horizon*
Five original high-resolution (2560×1440 optimized) landscapes with sky-segmented foreground depth layers and thumbnails become the default collection for new installs:
- **Cerro Torre** (`lumina-cerro`) — Granite spires beneath crisp alpine skies (`Work` mode default)
- **Desert Solstice** (`lumina-solstice`) — Twilight rock cairns framed by a warm coral sun
- **Lofoten Fjord** (`lumina-lofoten`) — Layered Nordic ridges under sunlit slate clouds
- **Alpine Night** (`lumina-alpine-night`) — Milky Way stars mirrored across still alpine water (`Chill` mode default)
- **Cloudline Alps** (`lumina-alps`) — Snow-capped peaks rising above golden clouds with automatic dark clock contrast

Existing users' personal wallpaper selections, custom uploaded wallpapers, IndexedDB blobs, framing metadata, and clock positions are **never overwritten**. Legacy scenes (`lumina-tatra`, `builtin`, `dusk`, `glen`, `mist`) remain available for backward compatibility with existing setups and backups.

### 2. Wallpaper Collections (`Settings → Wallpaper`)
- Clean, expandable glass UI organized into **Current wallpaper**, **Your collections**, expandable **Collection management**, and **Slideshow**.
- Create, rename, delete (with confirmation), set active, reorder (`↑`/`↓`), and preview/use wallpapers.
- Built-in and uploaded custom wallpapers are referenced by ID only — **zero blob duplication**.
- Automatically prunes stale references when a custom wallpaper is deleted from IndexedDB.
- The default **Lumina Horizon** collection stays protected from deletion.
- Reusable Lumina-native glass dropdowns replace native browser `<select>` controls throughout Collections and Slideshow.

### 3. Automatic Wallpaper Slideshow (`Settings → Wallpaper`)
- Rotation modes: **Manual**, **Timed slideshow** (`5 min`, `10 min`, `15 min`, `30 min`, `1 hour`, or custom `1–1440 min`), and **On each new tab**.
- **Sequential** and **Random** ordering with **Avoid repeating last wallpaper**.
- Clean 2-column control grid, balanced checkbox/status footer, manual **Next wallpaper**, and **Pause / Resume** controls.
- Pre-boot resolution selects the next wallpaper and its clock position **before** the first render in *On each new tab* mode.
- **Multi-tab coordination**: uses the Web Locks API plus storage revision/`nextChangeAt` guards to prevent double-rotation across simultaneously open tabs.
- Zero background polling when no Lumina tabs are open.
- Respects **Shared setup** vs **Separate setups** via isolated storage keys (`slideshow:state:shared` vs `slideshow:state:mode:<id>`).

### 4. Dock Controls Visibility & Popup Fix (`Settings → Toolbar`)
- **Dock controls visibility** moved cleanly to **Settings → Toolbar**: `Always visible` (default) or `Hide until needed`.
- Contracts the dock's glass container symmetrically around app icons while hidden; narrow right-edge activation zone reveals controls after ~1 second of continuous hover with a 450 ms hide delay.
- Fixed Settings and Add (`+`) hover popup clipping by scoping `overflow: hidden` strictly to the collapsed state.
- Full keyboard (`:focus-within`), touch/no-hover (`@media (hover: none)`), and reduced-motion (`@media (prefers-reduced-motion: reduce)`) support.

### 5. Search-Engine Wheel Cycling
- Scroll the mouse wheel directly over the search-engine pill (`.sr-engine`) to cycle through configured providers with wrap-around and subtle throttling.
- Preserves click-to-open dropdown, keyboard navigation, search submission, and normal page scrolling.

### 6. Widget Removal & Persistence Reliability
- Safe ID-based `removeWidgetFromList()` and `hasWidgetInList()` guards in `remove()` and `moveToMode()` prevent stale-index removal or cross-mode mistakes if the active mode changes while a confirmation dialog is open.
- Added **Remove widget** action in the widget Settings popup footer.
- `flushSave()` persists pending debounced saves immediately on `pagehide` and `visibilitychange` (`hidden`).

## Permissions & Security
- **No new permissions added.** All existing MV3 permissions, background service worker behavior, and strict Content Security Policy remain unchanged.

## Verification
- `node --check js/*.js`: all modules syntax-OK.
- `node --test tests/*.test.mjs`: **51 / 51 passing**.
- `manifest.json` JSON validation and `git diff --check`: clean.
- Manually verified in unpacked Chrome by the maintainer prior to release.
