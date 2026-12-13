<p align="center"><img src="assets/lumina-logo.svg" width="112" height="112" alt="Lumina Tab logo"></p>

<h1 align="center">Lumina Tab</h1>

<p align="center"><b>A calm, TV-style new tab page with a depth-layered clock, app dock, widgets, and profiles.</b></p>

<p align="center">Built as a custom Chrome Manifest V3 extension using plain HTML, CSS, and ES modules with local-first storage.</p>

---

## Overview

Lumina Tab replaces Chrome's default New Tab page with an ambient workspace built around your wallpaper. A customisable clock sits cleanly behind scene foreground cutouts, paired with a compact app dock, grid-snapping or free-floating widgets, profiles, and full local backup/restore.

## Features

- **Profiles & Separate Setups:** Switch between Chill, Work, and up to 5 custom modes (custom name + icon). When **Separate setups** is **off** (default), wallpapers and clocks stay separate per mode while dock apps, widgets, and preferences are shared; when **on**, each mode keeps its own independent dock, widgets, and settings.
- **App Dock & Cross-Profile Movement:** Add sites with **+**, drag links/tabs directly onto the dock, switch between Bar and Drawer styles, customise app icons, reorder tiles, and move dock apps across active profiles when Separate setups is enabled.
- **Widgets & Widget Presets:**
  - Supported widgets include **To-do**, **Sticky note**, **Notes**, **Focus timer (Pomodoro)**, **World clock**, **Calendar**, **Events**, **Weather forecast**, **Bookmark folders**, **App folder**, **GitHub**, **GitLab**, **Jira**, **Pinterest**, and **Gmail accounts**.
  - Snap to the responsive grid or toggle *Move widgets freely* in Settings.
  - **Built-in & Custom Presets:** Apply built-in arrangements (**Minimal**, **Focus**, **Productivity**, **Dashboard**, **Personal**) sized to your screen from **Settings → Widgets** or **+ → Widgets**, or save, rename, apply, and delete your own custom presets.
- **Bookmark Folders Widget:** Browse your Bookmarks bar folders with folder sorting, nested popovers, and live Chrome tab group status indicators (native Chrome bookmarks and tab groups remain managed by Chrome).
- **Clock Customisation:** Adjust position (drag anywhere or snap to the widget grid), size, weight, colour (auto contrast, palette swatches, or custom), fade, 12/24-hour format, optional seconds, and top-bar mini clock mode.
- **Wallpapers & 3D Depth Framing:** Choose built-in layered scenes (*Mountains*, *Dusk*, *Glen*, *Mist*) or upload your own photos, frame and zoom them interactively, and optionally download the local **3D Wallpaper Engine** depth model (Depth Anything V2 Small) to layer the foreground in front of the clock.
- **Complete Backup & Restore (`.zip` & Legacy `.json`):**
  - Exports a versioned `lumina-tab-backup-YYYY-MM-DD.zip` archive containing settings, profiles, Separate setups state, dock apps, widgets, widget presets, Notes, extracted custom icons, and all IndexedDB wallpaper blobs + framing metadata.
  - Strictly excludes connected-service tokens (`pinterest:*`, `gitlab:*`, `jira:*`), Events secret calendar URLs, transient caches, and browser data.
  - Restores safely with archive/asset validation, confirmation summary, automatic pre-restore rollback snapshot on failure, and backwards compatibility with legacy `{ betterTab: 1 }` JSON backups.
- **Custom Tab Title & Icon:** Override the browser tab strip title and favicon independently without changing Lumina Tab's product identity or version display in Settings → About.
- **Header Button Visibility:** Choose **Always visible** or **Show on hover** (revealing controls smoothly on mouse hover, keyboard focus, open menus, and touchscreens without layout shift).
- **Compact Icon Picker:** Anchor-positioned, viewport-clamped icon popover with category filtering, search, keyboard navigation (`Arrow` keys, `Home`, `End`, `Escape`), custom image upload, and reset to default.
- **Search, Notes, Night Mode & Keep Watching:** Built-in search bar (with engine picker and app matching), Notes overlay, dim Night mode toggle, and optional Keep watching cards (Prime Video, Netflix, JioHotstar).
- **GitHub Updates & Releases:** Checks public GitHub Releases (`siddiqui-furqan/lumina-tab`) with clear loading, up-to-date, empty-releases, rate-limit, HTTP error, and offline retry states, linking directly to the release and `.zip` download.

---

## System Requirements

- **Browser:** Google Chrome (or any Chromium-based browser supporting Manifest V3 such as Microsoft Edge, Brave, Arc, Opera, or Vivaldi).
- **Optional 3D Wallpaper Engine:** A browser supporting WebAssembly and `OffscreenCanvas` (requires ~27 MB model download on first opt-in).

---

## Installation (Load Unpacked)

Lumina Tab runs as an unpacked Manifest V3 browser extension:

1. Download `Lumina-Tab-vX.Y.Z.zip` from the [GitHub Releases page](https://github.com/siddiqui-furqan/lumina-tab/releases) and extract it to a permanent folder (for example `Documents\Lumina-Tab`), **or** clone this repository:
   ```sh
   git clone https://github.com/siddiqui-furqan/lumina-tab.git
   ```
2. Open `chrome://extensions` (`edge://extensions` on Edge, `brave://extensions` on Brave).
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the folder containing `manifest.json`.
5. Open a new tab and choose **Keep it** if Chrome prompts to confirm the New Tab override.

---

## Updating Lumina Tab

Unpacked extensions do not auto-update in Chrome. Lumina Tab checks GitHub Releases once per day (or manually via **Settings → About → Check now**) and notifies you when a newer stable release is published:

1. Download the latest `Lumina-Tab-vX.Y.Z.zip` from the update notice or **Settings → About → Releases**.
2. Extract its contents over your existing Lumina Tab folder (replacing the old extension files).
3. Open `chrome://extensions` and click the **Reload** (`↻`) button on the Lumina Tab card.

Your settings, modes, apps, widgets, presets, notes, and wallpapers stay stored in your browser.

---

## Backing Up & Restoring Data

1. Open **Settings → Advanced → Backup**.
2. Click **Export** to save a complete `lumina-tab-backup-YYYY-MM-DD.zip` archive (settings, profiles, widgets, presets, notes, custom icons, and uploaded wallpapers).
3. Click **Import** and choose either a `.zip` backup or a legacy `.json` backup to preview a summary and confirm replacement.
4. After restoring, connected service logins remain on your device if already signed in, while Events calendar feed links (intentionally excluded for privacy) and Google account widgets can be reconnected as needed.

---

## Privacy & Local Storage

Lumina Tab has no developer backend, analytics, or tracking cookies.

- **Local Storage (`chrome.storage.local`):** Stores `state` (settings, profiles, shared setup, presets), `notes`, custom `icon:*` assets, weather preferences/cache, playback progress (`watch:*`), and optional connected-service credentials (`pinterest:*`, `gitlab:*`, `jira:*`).
- **IndexedDB (`bettertab`):** Stores uploaded wallpaper background/foreground/thumbnail blobs and framing metadata.
- **Cache Storage (`bettertab-engine-v2`):** Caches the optional Depth Anything V2 Small ONNX model (`~27 MB`) downloaded from Hugging Face only if you open the 3D Wallpaper Engine.
- **External Requests:** Made only for user-requested features—site icons/metadata when adding dock apps, [Open-Meteo](https://open-meteo.com/) weather forecasts, public GitHub Release checks (`api.github.com`), Gmail inbox feed (for the Gmail accounts widget using existing browser session), and integrations you explicitly connect.

---

## Permissions

| Permission | Why it is required |
| --- | --- |
| `storage`, `unlimitedStorage` | Save settings, modes, dock apps, widgets, notes, presets, custom icons, and wallpaper data locally |
| `favicon` | Render site favicons cleanly for dock shortcuts and bookmark links |
| `geolocation` | Optional current-location lookup for Weather |
| `bookmarks` | Read Bookmarks bar folders for the Bookmark folders widget |
| `tabs`, `tabGroups` | Display open tab group status and switch to or open folders as native Chrome tab groups |
| `<all_urls>` (host access) | Fetch app icons/page titles when adding shortcuts, and run optional Keep watching content scripts on supported video sites |

---

## Known Limitations

- **Unpacked updates are manual:** Chrome does not auto-install updates for unpacked extensions; follow [Updating Lumina Tab](#updating-lumina-tab).
- **Local HTTP preview mode:** Opening `newtab.html` directly over HTTP falls back to `localStorage` and cannot access `chrome.bookmarks` or `chrome.tabGroups` APIs; CORS applies outside the extension origin.
- **Legacy JSON imports:** Older `{ betterTab: 1 }` `.json` files do not include IndexedDB wallpaper blobs (existing wallpapers on the device are preserved during JSON restore).

---

## Development

There is no build pipeline—Lumina Tab uses plain HTML, CSS, and native browser ES modules.

```sh
# Check syntax across all modules
for f in js/*.js; do node --check "$f"; done
```

Key files:
- `newtab.html`, `styles.css` — New Tab layout, dialogs, themes, and animations
- `js/app.js` — Application boot, profiles/Separate setups, dock, clock, wallpapers, and settings
- `js/backup.js`, `js/unzip.js` — Versioned ZIP backup/restore with validation and rollback
- `js/presets.js` — Built-in & custom widget presets and resolution-aware grid packer
- `js/widgets.js`, `js/widgets-more.js`, `js/bookmark-widgets.js` — Floating grid/free widget layer and widget modules
- `js/updates.js` — GitHub Releases API checker & semver comparison
- `js/icon-library.js` — Searchable, keyboard-navigable vector icon picker

---

## Credits & Licence

Lumina Tab is a customised and rebranded fork of **BetterTab** by [Rahul](https://github.com/rahul-codes-insta), originally released under the MIT License. All original copyright and permission notices remain intact in [LICENSE](LICENSE).

Released under the [MIT License](LICENSE).
