<p align="center">
  <img src="assets/lumina-logo.svg" width="96" height="96" alt="Lumina Tab">
</p>

<h1 align="center">Lumina Tab</h1>

<p align="center">
  A quiet, depth-layered Chrome New Tab workspace with modes, an app dock, and local-first widgets.
</p>

<p align="center">
  <a href="https://github.com/siddiqui-furqan/lumina-tab/releases/tag/v1.0.1"><img src="https://img.shields.io/github/v/release/siddiqui-furqan/lumina-tab?label=release&color=6366f1" alt="Lumina Tab v1.0.1"></a>
  <img src="https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white" alt="Chrome Manifest V3">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2ea44f" alt="MIT License"></a>
  <a href="https://github.com/siddiqui-furqan/lumina-tab/stargazers"><img src="https://img.shields.io/github/stars/siddiqui-furqan/lumina-tab?style=flat&color=f59e0b" alt="GitHub stars"></a>
</p>

<p align="center">
  <a href="https://github.com/siddiqui-furqan/lumina-tab/releases/download/v1.0.1/Lumina-Tab-v1.0.1.zip"><img src="https://img.shields.io/badge/Download-Lumina%20Tab%20v1.0.1-6366f1?style=for-the-badge&logo=googlechrome&logoColor=white" height="40" alt="Download Lumina Tab v1.0.1"></a>
</p>

<p align="center">
  <sub><a href="#visual-showcase">Showcase</a> · <a href="#features">Features</a> · <a href="#installation">Installation</a> · <a href="#backup-and-restore">Backup &amp; Restore</a> · <a href="#privacy-and-permissions">Privacy &amp; Permissions</a> · <a href="#development">Development</a></sub>
</p>

---

## Visual Showcase

<p align="center">
  <img src="assets/screenshots/lumina-home.jpg" width="820" alt="Lumina Tab Chill mode showing the depth-layered clock behind dusk hills, search bar, and app dock">
</p>
<p align="center"><sub><b>Chill mode:</b> depth-layered clock behind foreground scenery, unified search bar, and app dock.</sub></p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="assets/screenshots/lumina-work-mode.jpg" alt="Work mode with Focus preset widgets and mountain scene"><br>
      <sub><b>Work mode &amp; presets:</b> Focus preset (Pomodoro, Sticky note, To-do) with a separate scene and clock.</sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/screenshots/lumina-picker-apps.jpg" alt="App picker dialog with search bar and Chill/Work picks"><br>
      <sub><b>App picker:</b> curated Chill and Work picks alongside a custom-link form.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="assets/screenshots/lumina-picker-search.jpg" alt="Live search across Chill and Work picks in the picker"><br>
      <sub><b>Live picker search:</b> filters across both Chill and Work picks as you type.</sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/screenshots/lumina-picker-widgets.jpg" alt="Widgets and Presets tab in the picker"><br>
      <sub><b>Widgets &amp; presets:</b> apply screen-aware presets or add individual widgets.</sub>
    </td>
  </tr>
</table>

---

## What is Lumina Tab?

New tab pages usually go to one of two extremes: a stark blank screen or a noisy feed competing for attention. Lumina Tab gives you a calm, uncluttered canvas instead—a full-bleed scene with a clock tucked behind the horizon, a compact dock for the sites you open every day, and widgets that stay out of the way until you need them.

It is built with plain HTML, CSS, and native ES modules with no build step, no developer backend, and local-first storage inside your browser.

---

## Features

### Scenes & Depth-Layered Clock
- **Four built-in layered scenes:** *Mountains*, *Dusk*, *Glen*, and *Mist*, each with pre-cut foreground layers.
- **Custom wallpapers & 3D Wallpaper Engine:** Upload your own photos, frame and zoom them interactively, and optionally download the on-device **3D Wallpaper Engine** (~27 MB Depth Anything V2 Small ONNX model) to generate depth cutouts locally in your browser.
- **Flexible clock:** Drag the clock freely or snap it to the widget grid, customize size, weight, fade, 12/24-hour format, seconds, top-bar mini mode, and automatic contrast or custom colours.

### Dock, Search & Picker
- **App dock:** Add links with **+** or drag tabs and URLs directly onto the bar; switch between **Bar** and **Drawer** layouts, reorder tiles, and move apps across modes when *Separate setups* is enabled.
- **Unified search:** Search your dock apps and the web from one bar (Google, DuckDuckGo, Bing, Claude, ChatGPT, Perplexity, and more), or start typing anywhere on the page.
- **Searchable `+` picker:** Filter Chill and Work app picks or widgets instantly from the pinned search bar, or add any website URL with automatic icon resolution and a searchable vector/custom icon picker.

### Modes & Separate Setups
- Switch between **Chill**, **Work**, and up to **5 custom modes** (custom names and icons).
- **Shared setup (default):** Each mode keeps its own wallpaper and clock placement while dock apps, widgets, and preferences stay shared.
- **Separate setups:** Turn on *Separate setups* in Settings so each mode maintains its own independent dock, widgets, and settings.

### Widgets, Presets & Bookmarks
- **15 built-in widgets:** *To-do*, *Sticky note*, *Notes*, *Pomodoro*, *World clock*, *Calendar*, *Events*, *Weather*, *Bookmark folders*, *App folder*, *GitHub contributions*, *GitLab*, *Jira*, *Pinterest*, and *Gmail accounts*.
- **Grid or free placement:** Snap widgets to a responsive grid or toggle *Move widgets freely*.
- **Built-in & custom presets:** Apply resolution-aware built-in presets (*Minimal*, *Focus*, *Productivity*, *Dashboard*, *Personal*) or save, rename, apply, and delete your own presets.
- **Bookmark folders widget:** Browse Chrome Bookmarks bar folders with sorting, nested popovers, and live Chrome tab group status indicators.

### Notes, Night Mode & Keep Watching
- **Notes & Night mode:** Built-in Notes overlay (`#notes` or dock tile) with pinned notes, Night mode dimming, custom tab title/icon override, and **Always visible** or **Show on hover** header controls.
- **Keep watching:** Optional playback progress cards for **Prime Video** (`primevideo.com` and 11 regional Amazon `/gp/video/*` storefronts), **Netflix**, and **JioHotstar**, stored locally.

### Gmail & Optional Integrations
- **Gmail accounts widget:** Reads signed-in Gmail slots from your existing browser session via the background service worker (preventing browser HTTP Basic Auth prompts), scans past up to two empty/expired slots, syncs across open tabs, preserves cached accounts offline, and includes a hover-only refresh button.
- **GitHub, GitLab, Jira & Pinterest:** Optional integrations you connect yourself; Pinterest uses `chrome.identity` OAuth when configured.

---

## Installation

Lumina Tab is distributed as an unpacked Chrome Manifest V3 extension (it is not published on the Chrome Web Store).

1. Download **[Lumina-Tab-v1.0.1.zip](https://github.com/siddiqui-furqan/lumina-tab/releases/download/v1.0.1/Lumina-Tab-v1.0.1.zip)** from the [v1.0.1 release](https://github.com/siddiqui-furqan/lumina-tab/releases/tag/v1.0.1) and unzip it to a permanent folder (for example `Documents\Lumina-Tab`).
2. Open `chrome://extensions` (also supported in Edge `edge://extensions`, Brave `brave://extensions`, Arc, Opera, and Vivaldi).
3. Turn on **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the folder that contains **`manifest.json` directly inside it** (alongside `js/`, `assets/`, and `vendor/`—if unzipping created a nested folder, pick the inner one).
5. Open a new tab and choose **Keep it** if Chrome asks to confirm the New Tab change.

---

## Getting Started

1. **Choose a scene:** Open **Settings → Wallpaper** to pick a built-in scene or upload your own image.
2. **Position the clock:** Drag the clock on screen or adjust size, weight, fade, and format in **Settings → Clock**.
3. **Build your dock & widgets:** Click **+** to search popular apps, add custom links, apply a widget preset, or place individual widgets.
4. **Configure modes:** Switch between **Chill** and **Work** in the top-left bar, or enable **Separate setups** in **Settings** for independent per-mode docks and widgets.

---

## Updating

Unpacked extensions do not auto-update in Chrome. Lumina Tab checks public GitHub Releases once per day (or manually in **Settings → About → Check now**) and notifies you when a newer stable version is published:

1. Download the latest `Lumina-Tab-v<version>.zip` from [GitHub Releases](https://github.com/siddiqui-furqan/lumina-tab/releases).
2. Extract the archive over your existing Lumina Tab folder (keeping `manifest.json` at the folder root).
3. Open `chrome://extensions` and click **Reload** (`↻`) on Lumina Tab.

Your settings, modes, apps, widgets, presets, notes, and wallpapers remain stored in your browser.

---

## Backup and Restore

Open **Settings → Advanced → Backup** to **Export** or **Import**:

- **ZIP v2 backups (`lumina-tab-backup-YYYY-MM-DD.zip`):** Includes settings, profiles, Separate setups state, dock apps, widgets, custom presets, Notes, custom icons, and IndexedDB wallpaper blobs + framing metadata.
- **Legacy JSON backups:** Older `{ betterTab: 1 }` `.json` backups are supported on import (existing device wallpapers are preserved).
- **Privacy exclusions:** Connected-service credentials (`pinterest:*`, `gitlab:*`, `jira:*`), Events secret `.ics` calendar URLs, transient caches (`upd:*`, `gacc:*`, `wx:cache`, `bm:folders`, `popicons`), and browser data are excluded.
- **Rollback safety:** If a restore write fails mid-way, Lumina Tab rolls back to your pre-restore snapshot. If startup data is ever damaged, a recovery dialog lets you **Save a copy** or **Start fresh** while keeping notes and wallpapers.

---

## Privacy and Permissions

Lumina Tab has no developer server, analytics, or tracking cookies. All personal data stays in your browser (`chrome.storage.local` for settings/apps/widgets/notes/icons/tokens, IndexedDB `bettertab` for wallpaper blobs, and Cache Storage `bettertab-engine-v2` if you opt into the 3D Wallpaper Engine).

**External network requests** are made only for features you use: resolving app icons/titles when adding shortcuts (including iTunes Search for verified App Store icons), [Open-Meteo](https://open-meteo.com/) weather forecasts, public GitHub Release checks (`api.github.com`), Hugging Face model download when opening the optional 3D Wallpaper Engine, Gmail Atom feed checks in the background worker, and integrations you explicitly connect.

<details>
<summary><b>Permissions declared in manifest.json and why each is required</b></summary>

| Permission | Purpose |
| --- | --- |
| `storage`, `unlimitedStorage` | Store settings, modes, apps, widgets, presets, notes, custom icons, and wallpaper data locally |
| `favicon` | Render favicons for dock shortcuts and bookmark widgets via Chrome's `/_favicon/` endpoint |
| `geolocation` | Optional current-location lookup for the Weather widget |
| `bookmarks` | Read Bookmarks bar folders for the Bookmark folders widget |
| `tabs`, `tabGroups` | Show open Chrome tab group status and switch to or open bookmark folders as tab groups |
| `identity` | Optional Pinterest OAuth sign-in flow (`chrome.identity.launchWebAuthFlow`) |
| `declarativeNetRequestWithHostAccess` | Strip `WWW-Authenticate` headers on background Gmail feed checks to prevent browser auth popups |
| `<all_urls>` (host access) | Fetch app icons/page metadata when adding dock shortcuts, and run optional Keep watching content scripts on supported video sites |

</details>

---

## Development

Lumina Tab uses plain HTML, CSS, and native ES modules with no build step.

```sh
# Validate JS syntax across all modules
for f in js/*.js; do node --check "$f"; done

# Run unit tests (Node 20+)
node --test tests/*.test.mjs
```

- `manifest.json` — Extension manifest (MV3), background worker, permissions, and content scripts
- `newtab.html`, `styles.css` — New Tab markup, glass dialogs, themes, and responsive layout
- `js/app.js` — Bootstrapping, recovery screen, modes/Separate setups, dock, clock, presets, and settings
- `js/background.js` — MV3 service worker for background Gmail Atom feed checks and DNR session rule
- `js/icons.js`, `js/icon-library.js`, `js/picker-utils.js` — Icon pipeline, picker search/cache helpers, and vector icon picker
- `js/backup.js`, `js/unzip.js` — ZIP v2 backup/restore with archive bounds checks and transactional rollback
- `js/widgets.js`, `js/widgets-more.js`, `js/bookmark-widgets.js`, `js/google-widget.js`, `js/team-widgets.js` — Widget layer and built-in widgets
- `js/updates.js` — GitHub Releases checker and SemVer comparison
- `engine.html`, `engine.css`, `js/engine.js`, `vendor/ort/` — Optional local 3D Wallpaper Engine

---

## Roadmap

- Continue refining cross-browser Chromium reliability, icon consistency, and widget polish.
- Explore optional **Keep Listening** (Spotify Web Player) and **Lumina-native Bookmarks strip** additions in a future minor release (`v1.1.0`).
- Evaluate Chrome Web Store packaging once unpacked release milestones stabilize.

---

## Acknowledgements and License

Lumina Tab is built upon **BetterTab** by [Rahul](https://github.com/rahul-codes-insta), originally released under the MIT License. All original copyright and permission notices are preserved in [LICENSE](LICENSE).

Licensed under the [MIT License](LICENSE).
