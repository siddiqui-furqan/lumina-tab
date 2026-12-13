<p align="center"><img src="assets/lumina-logo.svg" width="112" height="112" alt="Lumina Tab logo"></p>

<h1 align="center">Lumina Tab</h1>

<p align="center"><b>An ambient, TV-style Chrome new tab page with a depth-layered clock, app dock, widgets, and profiles.</b></p>

<p align="center">
  <a href="https://github.com/siddiqui-furqan/lumina-tab/releases/latest"><img src="https://img.shields.io/github/v/release/siddiqui-furqan/lumina-tab?label=release&color=6366f1" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white" alt="Chrome Manifest V3">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2ea44f" alt="MIT License"></a>
  <a href="https://github.com/siddiqui-furqan/lumina-tab/stargazers"><img src="https://img.shields.io/github/stars/siddiqui-furqan/lumina-tab?style=flat&color=f59e0b" alt="GitHub stars"></a>
</p>

<p align="center">
  <a href="https://github.com/siddiqui-furqan/lumina-tab/releases/latest"><img src="https://img.shields.io/badge/Download-Latest%20Release-6366f1?style=for-the-badge&logo=googlechrome&logoColor=white" height="42" alt="Download Latest Release"></a>
</p>

<p align="center">
  1. Download and unzip the latest release ZIP into a permanent folder<br>
  2. Open <code>chrome://extensions</code> and enable <b>Developer mode</b><br>
  3. Click <b>Load unpacked</b> and select the folder containing <code>manifest.json</code><br>
  4. Open a new tab and choose <b>Keep it</b> if Chrome prompts
</p>

<p align="center"><sub>Jump to <a href="#installation">Installation</a> · <a href="#features">Features</a> · <a href="#backup-and-restore">Backup &amp; Restore</a> · <a href="#troubleshooting">Troubleshooting</a></sub></p>

---

## Why Lumina Tab

Most new tab pages either blind you with a blank screen or overwhelm you with feeds, counters, and clutter. Lumina Tab treats your New Tab page like a calm, ambient home screen: a full-bleed wallpaper with a clock tucked naturally behind foreground scenery, paired with a compact dock, optional widgets, and distinct modes for different parts of your day.

- **Calm by design:** Your wallpaper and clock take centre stage; controls and headers can stay subtle or appear only on hover.
- **Local-first & private:** No developer backend, accounts, or analytics. Your settings, notes, wallpapers, and watch progress stay in your browser.
- **Flexible workspaces:** Switch between **Chill**, **Work**, and custom modes—sharing your dock and widgets by default, or splitting them into independent setups.
- **Zero build overhead:** Built with plain HTML, CSS, and native ES modules so new tabs open fast.

---

## Visual Showcase

<p align="center">
  <img src="assets/screenshot.jpg" width="820" alt="Lumina Tab new tab preview showing a depth-layered clock behind mountain scenery, search bar, and app dock">
</p>

---

## Features

### Wallpapers & Depth-Layered Clock
- **Built-in layered scenes:** Choose from *Mountains*, *Dusk*, *Glen*, and *Mist*, each with pre-cut foreground layers.
- **Custom photos & 3D Wallpaper Engine:** Upload your own images, adjust framing and zoom, and optionally download the on-device **3D Wallpaper Engine** (~27 MB Depth Anything V2 Small ONNX model) to generate depth masks locally so the clock sits behind your subject.
- **Clock customisation:** Drag the clock anywhere or snap it to the widget grid, adjust size, weight, fade, 12/24-hour format, optional seconds, top-bar mini clock mode, and automatic contrast or custom colours.
- **Custom tab title & icon:** Override the browser tab strip title and favicon independently without altering Lumina Tab's identity in Settings.

### App Dock & Search
- **Smart dock:** Add shortcuts with **+** or drag links/tabs directly onto the dock; switch between **Bar** and **Drawer** styles and reorder tiles.
- **Compact icon picker:** Viewport-clamped icon popover with category filtering, search, keyboard navigation (`Arrow` keys, `Home`, `End`, `Escape`), custom image upload, and reset to default.
- **Unified search:** Search your dock apps and the web from one bar (supporting Google, DuckDuckGo, Bing, Claude, ChatGPT, Perplexity, and more), or start typing on the page to focus search.

### Profiles & Separate Setups
- Switch between **Chill**, **Work**, and up to **5 custom modes** with custom names and icons.
- **Shared setup (default):** When **Separate setups** is **off**, each mode keeps its own wallpaper and clock placement while dock apps, widgets, and preferences remain shared.
- **Separate setups:** When **Separate setups** is **on**, each mode maintains its own independent dock, widgets, and settings, with one-click movement of dock apps and widgets across active modes.

### Widgets & Widget Presets
- **Built-in widgets:** **To-do**, **Sticky note**, **Notes**, **Focus timer (Pomodoro)**, **World clock**, **Calendar**, **Events**, **Weather forecast**, **Bookmark folders**, **App folder**, **GitHub**, **GitLab**, **Jira**, **Pinterest**, and **Gmail accounts**.
- **Grid or free-floating layout:** Snap widgets to the responsive grid or enable *Move widgets freely* in Settings.
- **Built-in & custom presets:** Apply resolution-aware built-in presets (**Minimal**, **Focus**, **Productivity**, **Dashboard**, **Personal**) from **Settings → Widgets** or **+ → Widgets**, or save, rename, apply, and delete your own custom presets.

### Bookmark Folders
- Browse your Chrome Bookmarks bar folders directly from a widget with folder sorting, nested popovers, and live Chrome tab group indicators. Native Chrome bookmarks and tab groups remain managed by Chrome.

### Notes & Night Mode
- **Notes:** Built-in notes overlay accessible from the dock, search, or `#notes`, with pinned/starred notes.
- **Night mode:** Dim the page gently for late-evening browsing, and choose **Always visible** or **Show on hover** for header controls.

### Keep Watching
- Optional playback progress cards for **Prime Video** (across `primevideo.com` and 11 regional Amazon `/gp/video/*` storefronts), **Netflix**, and **JioHotstar**, stored locally in your browser.

### Backup & Restore
- Export a single versioned `.zip` backup (`lumina-tab-backup-YYYY-MM-DD.zip`) containing settings, profiles, Separate setups state, dock apps, widgets, custom presets, Notes, custom icons, and all IndexedDB wallpaper blobs + framing metadata.
- Supports both ZIP v2 backups and legacy `{ betterTab: 1 }` `.json` backups with strict validation and automatic rollback if a restore fails.

### Gmail & Connected Integrations
- **Gmail accounts:** Displays signed-in Gmail accounts from your existing browser session (scanning past up to two empty/expired slots), syncs across open tabs with a 1-minute shared throttle, preserves cached accounts offline, and offers a subtle hover-only manual refresh button.
- **GitHub, GitLab, Jira & Pinterest:** Optional integrations you connect yourself; Pinterest uses `chrome.identity` OAuth when configured.

---

## Installation

Lumina Tab is distributed as an unpacked Chrome Manifest V3 extension (it is not on the Chrome Web Store).

1. Download `Lumina-Tab-v<version>.zip` from the [GitHub Releases page](https://github.com/siddiqui-furqan/lumina-tab/releases/latest) and extract it to a permanent folder (for example `Documents\Lumina-Tab`).
   > **Tip:** Make sure you choose the folder that contains `manifest.json` directly inside it (next to `js/`, `assets/`, and `vendor/`), not an outer wrapper folder.
2. Open `chrome://extensions` (also works in Edge `edge://extensions`, Brave `brave://extensions`, Arc, Opera, and Vivaldi).
3. Turn on **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select your `Lumina-Tab` folder.
5. Open a new tab and choose **Keep it** when Chrome asks to confirm the New Tab override.

---

## Getting Started

1. **Pick a scene or upload a wallpaper:** Open **Settings → Wallpaper** to switch between built-in scenes or upload your own photo.
2. **Adjust the clock:** Drag the clock directly on screen or open **Settings → Clock** to tune size, colour, fade, 12/24h format, and seconds.
3. **Add your apps & widgets:** Click **+** in the top bar (or right-click the dock/canvas) to add sites, apply a widget preset, or place individual widgets.
4. **Set up modes:** Switch between **Chill** and **Work** in the top bar, or enable **Separate setups** in **Settings** if you want independent docks and widgets per mode.

---

## Updating

Unpacked extensions do not auto-update in Chrome. Lumina Tab checks public GitHub Releases once per day (or manually via **Settings → About → Check now**) and shows a notice when a newer stable version is available:

1. Download the latest `Lumina-Tab-v<version>.zip` from the update notice or [GitHub Releases](https://github.com/siddiqui-furqan/lumina-tab/releases).
2. Extract the ZIP contents over your existing Lumina Tab folder (replacing the old extension files while keeping `manifest.json` at the folder root).
3. Open `chrome://extensions` and click **Reload** (`↻`) on the Lumina Tab card.

Your settings, modes, dock apps, widgets, presets, notes, and wallpapers stay stored in your browser.

---

## Backup and Restore

1. Open **Settings → Advanced → Backup**.
2. Click **Export** to save a complete `lumina-tab-backup-YYYY-MM-DD.zip` archive.
3. Click **Import** and choose a `.zip` backup (or a legacy `.json` backup) to preview a summary and confirm replacement.

**What is excluded from backups for your privacy:**
- Connected-service credentials (`pinterest:*`, `gitlab:*`, `jira:*`)
- Events widget secret calendar `.ics` URLs
- Transient caches (`upd:*`, `gacc:*`, `wx:cache`, `bm:folders`, `popicons`)
- Native Chrome bookmarks, tab groups, and browser cookies

If a restore write fails mid-way, Lumina Tab automatically rolls back to your pre-restore snapshot.

---

## Privacy and Local Storage

Lumina Tab has no developer backend, telemetry, or tracking cookies.

- **`chrome.storage.local`:** Stores `state` (settings, profiles, shared setup, presets), `notes`, custom `icon:*` assets, weather preferences/cache, playback progress (`watch:*`), and optional integration tokens (`pinterest:*`, `gitlab:*`, `jira:*`).
- **IndexedDB (`bettertab`):** Stores uploaded wallpaper background, foreground, and thumbnail blobs plus framing metadata.
- **Cache Storage (`bettertab-engine-v2`):** Caches the optional Depth Anything V2 Small ONNX model (~27 MB) downloaded from Hugging Face only when you open the 3D Wallpaper Engine.
- **External requests:** Made only for user-requested features—app icons/titles when adding dock shortcuts, [Open-Meteo](https://open-meteo.com/) weather forecasts, public GitHub Release checks (`api.github.com`), Gmail inbox feed (using your existing browser session in the background worker), and integrations you explicitly connect.

---

## Permissions

| Permission | Why it is required |
| --- | --- |
| `storage`, `unlimitedStorage` | Save settings, modes, dock apps, widgets, notes, presets, custom icons, and wallpaper data locally |
| `favicon` | Render site favicons cleanly for dock shortcuts and bookmark links |
| `geolocation` | Optional current-location lookup for Weather |
| `bookmarks` | Read Bookmarks bar folders for the Bookmark folders widget |
| `tabs`, `tabGroups` | Display open tab group status and switch to or open folders as native Chrome tab groups |
| `identity` | Optional Pinterest OAuth sign-in flow for the Pinterest widget |
| `declarativeNetRequestWithHostAccess` | Strip `WWW-Authenticate` headers on background Gmail feed checks to prevent browser auth popups |
| `<all_urls>` (host access) | Fetch app icons/page titles when adding shortcuts, and run optional Keep watching content scripts on supported video sites |

---

## Troubleshooting

- **"Manifest file is missing or unreadable":** The folder selected in **Load unpacked** does not contain `manifest.json` directly inside it. If unzipping created a nested folder (such as `Lumina-Tab\Lumina-Tab`), select the inner folder that sits alongside `js/`, `assets/`, and `vendor/`.
- **Extension disappeared or stopped loading:** The unpacked folder was moved, renamed, or deleted. Keep it in a permanent location (such as `Documents\Lumina-Tab`) and load it again.
- **Startup recovery screen:** If saved setup data is ever damaged, Lumina Tab shows a recovery dialog instead of a blank page so you can **Save a copy** of your raw storage data or **Start fresh** while keeping your notes and wallpapers.
- **Local HTTP preview mode:** Opening `newtab.html` directly over HTTP falls back to `localStorage`; Chrome extension APIs (`bookmarks`, `tabGroups`, `identity`, `background` worker) are only active when loaded as an extension.

---

## Development and Project Structure

Lumina Tab uses plain HTML, CSS, and native browser ES modules with no build pipeline.

```sh
# Check syntax across all JS modules
for f in js/*.js; do node --check "$f"; done

# Run unit tests (Node 20+)
node --test tests/*.test.mjs
```

Key files:
- `manifest.json` — Extension manifest (MV3), permissions, background worker, and content scripts
- `newtab.html`, `styles.css` — New Tab layout, dialogs, themes, and responsive styling
- `js/app.js` — Bootstrapping, recovery screen, profiles/Separate setups, dock, clock, and settings
- `js/background.js` — MV3 service worker for safe Gmail Atom feed checks and DNR session rule
- `js/backup.js`, `js/unzip.js` — Versioned ZIP v2 backup/restore with bounds checks and rollback
- `js/presets.js` — Built-in & custom widget presets and resolution-aware grid packer
- `js/widgets.js`, `js/widgets-more.js`, `js/bookmark-widgets.js`, `js/google-widget.js` — Widget layer and built-in widgets
- `js/updates.js` — GitHub Releases API checker, URL validation, and SemVer comparison
- `js/icons.js`, `js/icon-library.js` — Icon resolution pipeline and searchable vector icon picker
- `engine.html`, `engine.css`, `js/engine.js`, `vendor/ort/` — Optional local 3D Wallpaper Engine

---

## Roadmap

- Continue hardening backup portability, widget reliability, and cross-browser Chromium compatibility.
- Expand optional regional streaming adapters and widget polish based on user feedback.
- Explore Chrome Web Store packaging once unpacked stability milestones are complete.

---

## Acknowledgements and License

Lumina Tab is a customised and rebranded fork of **BetterTab** by [Rahul](https://github.com/rahul-codes-insta), originally released under the MIT License. All original copyright and permission notices remain intact in [LICENSE](LICENSE).

Released under the [MIT License](LICENSE).
