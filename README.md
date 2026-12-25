<div align="center">

<br>

<img src="assets/lumina-logo.svg" width="96" height="96" alt="Lumina Tab">

<h1>Lumina Tab</h1>

<p><strong>A new tab that feels like a quiet place, not another to-do list.</strong></p>

<p>
  <a href="https://github.com/siddiqui-furqan/lumina-tab/releases/tag/v1.1.0"><img src="https://img.shields.io/github/v/release/siddiqui-furqan/lumina-tab?label=release&color=6366f1" alt="Lumina Tab v1.1.0"></a>
  <img src="https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white" alt="Chrome Manifest V3">
  <img src="https://img.shields.io/badge/architecture-local--first-10b981" alt="Local-first">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2ea44f" alt="MIT License"></a>
  <a href="https://github.com/siddiqui-furqan/lumina-tab/stargazers"><img src="https://img.shields.io/github/stars/siddiqui-furqan/lumina-tab?style=flat&color=f59e0b" alt="GitHub stars"></a>
</p>

<p>
  <a href="https://github.com/siddiqui-furqan/lumina-tab/releases/download/v1.1.0/Lumina-Tab-v1.1.0.zip"><img src="https://img.shields.io/badge/Download%20v1.1.0-Lumina--Tab--v1.1.0.zip-6366f1?style=for-the-badge&logo=googlechrome&logoColor=white" height="42" alt="Download Lumina Tab v1.1.0"></a>
</p>

<p>
  <sub>
    <a href="#showcase">Showcase</a> &nbsp;·&nbsp;
    <a href="#why-lumina-tab">Why Lumina</a> &nbsp;·&nbsp;
    <a href="#highlights">Highlights</a> &nbsp;·&nbsp;
    <a href="#feature-walkthrough">Walkthrough</a> &nbsp;·&nbsp;
    <a href="#installation">Install</a> &nbsp;·&nbsp;
    <a href="#backup-and-restore">Backup</a> &nbsp;·&nbsp;
    <a href="#privacy-and-permissions">Privacy</a> &nbsp;·&nbsp;
    <a href="#roadmap">Roadmap</a>
  </sub>
</p>

<br>

</div>

---

## Showcase

<div align="center">
  <img src="assets/screenshots/lumina-v11-alpine-night.jpg" width="880" alt="Lumina Tab Chill mode showing Alpine Night with the depth-layered clock behind twin peaks, search bar, and app dock">
  <br>
  <sub><b>Lumina Horizon — Alpine Night (Chill mode):</b> depth-layered clock tucked behind twin alpine silhouettes, frosted search bar, and glass app dock.</sub>
</div>

<br>

<table>
  <tr>
    <td width="33%" align="center">
      <img src="assets/screenshots/lumina-v11-cloudline-alps.jpg" alt="Cloudline Alps with auto-dark depth-layered clock and dock"><br>
      <sub><b>Cloudline Alps</b><br>Golden clouds with automatic dark clock contrast.</sub>
    </td>
    <td width="33%" align="center">
      <img src="assets/screenshots/lumina-v11-collections.jpg" alt="Settings Wallpaper panel showing Desert Solstice, Lumina Horizon collection, and 2x2 Slideshow grid"><br>
      <sub><b>Collections &amp; Slideshow</b><br>Expandable collections and timed rotation controls.</sub>
    </td>
    <td width="33%" align="center">
      <img src="assets/screenshots/lumina-v11-dock-hidden.jpg" alt="Settings Toolbar showing Dock controls visibility set to Hide until needed with contracted dock"><br>
      <sub><b>Dock customization</b><br>Hide until needed contracts the dock around your apps.</sub>
    </td>
  </tr>
</table>

<br>

## Why Lumina Tab

New tab pages usually fall into one of two extremes: a stark blank screen or a cluttered feed competing for your attention. **Lumina Tab** gives you a calm, uncluttered canvas instead—a full-bleed landscape with a clock layered behind the terrain, a compact dock for the sites you visit every day, and widgets that stay out of sight until you open them.

<table>
  <tr>
    <td width="33%" valign="top">
      <strong>Depth-first design</strong><br>
      <sub>Five original <b>Lumina Horizon</b> layered scenes plus an optional on-device 3D depth engine for your own photos.</sub>
    </td>
    <td width="33%" valign="top">
      <strong>Zero build step</strong><br>
      <sub>Plain HTML, CSS, and native ES modules. No bundler, no telemetry, and no developer backend.</sub>
    </td>
    <td width="33%" valign="top">
      <strong>Local-first storage</strong><br>
      <sub>Settings, modes, notes, presets, and wallpapers live inside your browser with ZIP v2 backups.</sub>
    </td>
  </tr>
</table>

---

## Highlights

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Lumina Horizon, Collections &amp; Slideshow</h3>
      <p>Enjoy five original layered scenes — <em>Cerro Torre</em>, <em>Desert Solstice</em>, <em>Lofoten Fjord</em>, <em>Alpine Night</em>, and <em>Cloudline Alps</em> — or organize built-in and uploaded wallpapers into multiple independent <strong>Collections</strong> without duplicating blobs. Rotate manually, on each new tab, or on a timed slideshow (5 min–24h) with sequential/random ordering and cross-tab coordination.</p>
      <p><sub>Optional on-device 3D Wallpaper Engine (~27 MB) · Legacy scenes remain preserved for existing users</sub></p>
    </td>
    <td width="50%" valign="top">
      <h3>Modes &amp; Separate Setups</h3>
      <p>Switch between <strong>Chill</strong>, <strong>Work</strong>, and up to <strong>5 custom modes</strong> from the top-left bar. Keep a shared dock and widget layout across modes by default, or enable <em>Separate setups</em> so every mode maintains its own workspace.</p>
      <p><sub>Per-mode wallpapers and clock placement · Independent docks and widgets when separated</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Dock, Search &amp; Live Picker</h3>
      <p>Drop tabs or URLs directly onto the dock, switch between <strong>Bar</strong> and <strong>Drawer</strong> layouts, optionally collapse Settings &amp; <code>+</code> until you hover the dock’s right edge (<strong>Toolbar → Dock controls visibility</strong>), and scroll the mouse wheel directly over the search-engine pill to switch providers instantly.</p>
      <p><sub>Strict icon identity matching · Searchable vector and custom icon picker · Zero-shift dock controls</sub></p>
    </td>
    <td width="50%" valign="top">
      <h3>15 Built-in Widgets &amp; Presets</h3>
      <p>Place <em>To-do</em>, <em>Sticky note</em>, <em>Notes</em>, <em>Pomodoro</em>, <em>World clock</em>, <em>Calendar</em>, <em>Events</em>, <em>Weather</em>, <em>Bookmark folders</em>, <em>App folder</em>, <em>GitHub</em>, <em>GitLab</em>, <em>Jira</em>, <em>Pinterest</em>, and <em>Gmail accounts</em> on a responsive grid or freely.</p>
      <p><sub>Resolution-aware presets: Minimal, Focus, Productivity, Dashboard, Personal</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Notes &amp; Night Mode</h3>
      <p>Capture quick thoughts in the built-in <strong>Notes</strong> overlay (<code>#notes</code> or dock tile) with pinned notes, Night mode dimming, custom tab title/icon overrides, and <em>Always visible</em> or <em>Show on hover</em> header controls.</p>
    </td>
    <td width="50%" valign="top">
      <h3>Keep Watching &amp; Gmail</h3>
      <p>Resume playback on <strong>Prime Video</strong> (<code>primevideo.com</code> and 11 regional Amazon storefronts), <strong>Netflix</strong>, and <strong>JioHotstar</strong>. View signed-in <strong>Gmail</strong> accounts via background worker checks without browser auth popups.</p>
    </td>
  </tr>
</table>

---

## Feature Walkthrough

<table>
  <tr>
    <td width="54%" align="center">
      <img src="assets/screenshots/lumina-work-mode.jpg" alt="Work mode with Focus preset widgets and mountain scene">
    </td>
    <td width="46%" valign="middle">
      <h3>Work Mode &amp; Presets</h3>
      <p>Switch modes in one click to swap your entire atmosphere. Here, <strong>Work</strong> pairs the <em>Mountains</em> scene with the resolution-aware <strong>Focus</strong> preset—placing a Pomodoro timer, Sticky note, and To-do list neatly beside the clock.</p>
      <p>Save, rename, and reapply your own custom widget layouts anytime.</p>
    </td>
  </tr>
  <tr>
    <td width="46%" valign="middle">
      <h3>Curated &amp; Custom App Picker</h3>
      <p>Click <strong>+</strong> on the dock to browse curated <strong>Chill picks</strong> and <strong>Work picks</strong> with verified official icons, or paste any website URL below to resolve its title and artwork automatically.</p>
      <p>Prefer your own icon? Choose from the built-in vector library or upload a custom image.</p>
    </td>
    <td width="54%" align="center">
      <img src="assets/screenshots/lumina-picker-apps.jpg" alt="App picker dialog with Work picks and add-a-link bar">
    </td>
  </tr>
  <tr>
    <td width="54%" align="center">
      <img src="assets/screenshots/lumina-picker-search.jpg" alt="Live search filtering across Chill and Work picks">
    </td>
    <td width="46%" valign="middle">
      <h3>Instant Cross-Mode Search</h3>
      <p>Type into the pinned picker search bar to filter across both Chill and Work picks as well as widgets in real time—complete with clear button and empty states.</p>
    </td>
  </tr>
  <tr>
    <td width="46%" valign="middle">
      <h3>Widgets &amp; Presets</h3>
      <p>Apply a built-in preset like <em>Minimal</em>, <em>Focus</em>, <em>Productivity</em>, <em>Dashboard</em>, or <em>Personal</em>, or add individual widgets one by one. Drag widgets by their top bar or right-click any widget for its settings.</p>
    </td>
    <td width="54%" align="center">
      <img src="assets/screenshots/lumina-picker-widgets.jpg" alt="Widgets and Presets tab in the picker">
    </td>
  </tr>
</table>

---

## Installation

Lumina Tab is distributed as an unpacked Chrome **Manifest V3** extension (it is not published on the Chrome Web Store). Works in **Chrome**, **Edge**, **Brave**, **Arc**, **Opera**, and **Vivaldi**.

| Step | Action |
| :---: | :--- |
| **1** | Download **[`Lumina-Tab-v1.0.1.zip`](https://github.com/siddiqui-furqan/lumina-tab/releases/download/v1.0.1/Lumina-Tab-v1.0.1.zip)** from the [v1.0.1 release](https://github.com/siddiqui-furqan/lumina-tab/releases/tag/v1.0.1) and unzip it to a permanent folder (for example `Documents\Lumina-Tab`). |
| **2** | Open `chrome://extensions` (or `edge://extensions` / `brave://extensions`) and enable **Developer mode** in the top-right corner. |
| **3** | Click **Load unpacked** and select the folder that contains **`manifest.json` directly inside it** (alongside `js/`, `assets/`, and `vendor/`). |
| **4** | Open a new tab and choose **Keep it** if the browser asks to confirm your New Tab page. |

<details>
<summary><b>First-run quick setup &amp; updating from earlier versions</b></summary>

#### Getting Started
1. **Choose a scene:** Open **Settings → Wallpaper** to pick a built-in layered scene or upload your own photo.
2. **Position the clock:** Drag the clock anywhere on screen, or customize size, weight, fade, and 12/24h format in **Settings → Clock**.
3. **Build your dock &amp; widgets:** Click **+** to add shortcuts, apply a widget preset, or place individual widgets.
4. **Configure modes:** Switch between **Chill** and **Work** in the top-left bar, or turn on **Separate setups** in **Settings**.

#### Updating
Unpacked extensions do not auto-update in Chrome. Lumina Tab checks public GitHub Releases once per day (or manually via **Settings → About → Check now**) and notifies you when a newer stable version is published:
1. Download the latest `Lumina-Tab-v<version>.zip` from [GitHub Releases](https://github.com/siddiqui-furqan/lumina-tab/releases).
2. Extract the archive over your existing Lumina Tab folder (keeping `manifest.json` at the folder root).
3. Open `chrome://extensions` and click **Reload** (`↻`) on Lumina Tab.

Your settings, modes, dock apps, widgets, presets, notes, and wallpapers remain intact.

</details>

---

## Backup and Restore

Open **Settings → Advanced → Backup** to **Export** or **Import** your workspace at any time.

| Aspect | Behavior |
| --- | --- |
| **ZIP v2 Backups** | Exports `lumina-tab-backup-YYYY-MM-DD.zip` containing settings, modes, Separate setups state, dock apps, widgets, custom presets, Notes, custom icons, and IndexedDB wallpaper blobs + framing metadata. |
| **Legacy JSON Support** | Older `{ betterTab: 1 }` `.json` backups remain importable while preserving existing device wallpapers. |
| **Privacy Exclusions** | Connected-service credentials (`pinterest:*`, `gitlab:*`, `jira:*`), Events secret `.ics` URLs, transient caches (`upd:*`, `gacc:*`, `wx:cache`, `bm:folders`, `popicons`), and browser data are never exported. |
| **Rollback &amp; Recovery** | Bounded ZIP parsing (`unzip.js`) protects against malformed archives; if a restore write fails mid-way, Lumina Tab rolls back to your pre-restore snapshot. If startup data is ever damaged, a recovery screen lets you **Save a copy** or **Start fresh** without losing notes or wallpapers. |

---

## Privacy and Permissions

Lumina Tab has **no developer server, analytics, or tracking cookies**. All personal data stays locally in your browser (`chrome.storage.local`, IndexedDB `bettertab` for wallpaper blobs, and Cache Storage `bettertab-engine-v2` if you opt into the 3D Wallpaper Engine).

External network requests occur only for features you actively use: resolving app icons/titles when adding shortcuts (including iTunes Search for verified App Store icons), [Open-Meteo](https://open-meteo.com/) weather forecasts, public GitHub Release checks (`api.github.com`), Hugging Face model download when opening the optional 3D Wallpaper Engine, background Gmail Atom feed checks, and integrations you explicitly connect.

<details>
<summary><b>Permissions declared in <code>manifest.json</code> and why each is required</b></summary>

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

<details>
<summary><b>Architecture &amp; local development (no build step)</b></summary>

```sh
# Validate JS syntax across all modules
for f in js/*.js; do node --check "$f"; done

# Run unit tests (Node 20+)
node --test tests/*.test.mjs
```

| Path | Responsibility |
| --- | --- |
| `manifest.json` | Extension manifest (MV3), background worker, permissions, and content scripts |
| `newtab.html`, `styles.css` | New Tab markup, glass dialogs, themes, and responsive layout |
| `js/app.js` | Bootstrapping, recovery screen, modes/Separate setups, dock, clock, presets, and settings |
| `js/wallpaper-collections.js` | Wallpaper collection CRUD, slideshow rotation, and multi-tab coordination |
| `js/background.js` | MV3 service worker for background Gmail Atom feed checks and DNR session rule |
| `js/icons.js`, `js/icon-library.js`, `js/picker-utils.js` | Icon pipeline, picker search/cache helpers, and vector icon picker |
| `js/backup.js`, `js/unzip.js` | ZIP v2 backup/restore with archive bounds checks and transactional rollback |
| `js/widgets.js`, `js/widgets-more.js`, `js/bookmark-widgets.js`, `js/google-widget.js`, `js/team-widgets.js` | Widget layer and 15 built-in widgets |
| `js/updates.js` | GitHub Releases checker and SemVer comparison |
| `engine.html`, `engine.css`, `js/engine.js`, `vendor/ort/` | Optional local 3D Wallpaper Engine |

</details>

---

## What’s New in v1.1.0

- **Lumina Horizon** default collection — five original 2560×1440 layered landscapes (*Cerro Torre*, *Desert Solstice*, *Lofoten Fjord*, *Alpine Night*, and *Cloudline Alps*).
- **Wallpaper Collections** — create, rename, delete, reorder, and activate independent collections without duplicating uploaded blobs.
- **Automatic Slideshow** — Manual, Timed (`5 min–24h`), and *On each new tab* rotation with multi-tab Web Locks coordination and pre-boot resolution.
- **Dock controls visibility** — optional right-edge hover reveal under **Settings → Toolbar** with smooth glass contraction and unclipped popups.
- **Search-engine wheel cycling** — scroll directly over the search-engine selector to cycle through providers.
- **Widget removal reliability** — safe ID-based removal and move-to-mode guards, *Remove widget* in the widget Settings popup, and save flushing on hide/unload.

See the full details in [RELEASE_NOTES_v1.1.0.md](RELEASE_NOTES_v1.1.0.md).

---

## Roadmap

- Continue refining cross-browser Chromium reliability, icon consistency, and widget polish.
- Explore optional **Keep Listening** (Spotify Web Player) and **Lumina-native Bookmarks strip** additions in a future minor release (`v1.1.0`).
- Evaluate Chrome Web Store packaging once unpacked release milestones stabilize.

---

## Acknowledgements and License

Lumina Tab is built upon **BetterTab** by [Rahul](https://github.com/rahul-codes-insta), originally released under the MIT License. All original copyright and permission notices are preserved in [LICENSE](LICENSE).

<div align="center">

<br>

<sub>Released under the <a href="LICENSE">MIT License</a> · <a href="https://github.com/siddiqui-furqan/lumina-tab/releases/tag/v1.1.0">Download v1.1.0</a> · <a href="https://github.com/siddiqui-furqan/lumina-tab/issues">Report an issue</a></sub>

</div>
