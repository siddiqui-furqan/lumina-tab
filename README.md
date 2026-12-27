<div align="center">

<br>

<img src="assets/lumina-logo.svg" width="88" height="88" alt="Lumina Tab">

<h1>Lumina Tab</h1>

<p><strong>A calm, local-first new tab with adaptive clocks, layered scenes, live video loops, and modes that fit how you work.</strong></p>

<p>
  <a href="https://github.com/siddiqui-furqan/lumina-tab/releases/tag/v1.2.0"><img src="https://img.shields.io/github/v/release/siddiqui-furqan/lumina-tab?label=version&color=6366f1" alt="Lumina Tab v1.2.0"></a>
  <img src="https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white" alt="Chrome Manifest V3">
  <img src="https://img.shields.io/badge/storage-local--first-10b981" alt="Local-first">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2ea44f" alt="MIT License"></a>
</p>

<p>
  <a href="https://github.com/siddiqui-furqan/lumina-tab/releases/latest/download/Lumina-Tab-v1.2.0.zip"><img src="https://img.shields.io/badge/Download%20v1.2.0-ZIP-6366f1?style=for-the-badge&logo=googlechrome&logoColor=white" height="40" alt="Download Lumina Tab v1.2.0"></a>
</p>

<br>

<img src="assets/showcase/hero-regular.png" width="920" alt="Lumina Tab Regular mode showing Alpine Night with an adaptive Depth Clock, mode switcher, search bar, and frosted app dock">

</div>

<br>

Lumina Tab replaces Chrome’s default new tab with an uncluttered, customizable workspace built in plain HTML, CSS, and ES modules — with no build step, no developer backend, and local-first browser storage.

---

## Feature Overview

- **Adaptive wallpaper-aware clock** — Automatically derives harmonious gradients, glow, and contrast treatments from the active wallpaper (with full Light, Dark, palette, and custom colour control).
- **Depth & Normal clock styles** — Layers the clock behind supported mountain cut-outs, and falls back gracefully on flat photos, videos, animated images, and sandboxed HTML wallpapers.
- **38 built-in wallpapers + live uploads** — Curated **Regular**, **Work**, and **Gaming** collections (including 16 silent H.264 MP4 loops) plus custom image, GIF/WebP, MP4/WebM, and sandboxed offline HTML uploads.
- **Flexible modes** — Starts with **Regular**, **Work**, and **Gaming** and lets you add custom modes with either a shared setup or fully isolated per-mode docks, widgets, and preferences.
- **Category-based Apps & Widgets picker** — Filter apps across *All*, *Entertainment*, *Productivity*, *Gaming*, *AI*, *Social*, and *Other*, jump straight to **+ Custom app**, and add widgets or presets safely with preview, confirmation, and undo.
- **Non-destructive custom icons** — Preserves uploaded originals separately from display framing and auto-trims excess transparent padding safely.
- **ZIP v2 backup & restore** — Exports settings, modes, apps, widgets, presets, notes, custom icons, and IndexedDB wallpapers with rollback protection.
- **Opt-in folder updater** — Checks GitHub Releases daily and lets unpacked users opt in to SHA-256-verifying folder updates with backup, recovery journaling, and rollback.

---

## Visual Walkthrough

### Switchable Modes & Adaptive Clocks

Each mode carries its own atmosphere, collection, and clock treatment. In **Gaming mode**, live MP4 loops play silently in the background and pause automatically when the tab is hidden.

<table>
  <tr>
    <td width="50%" align="center">
      <img src="assets/showcase/gaming-mode.png" alt="Lumina Tab Gaming mode playing Crown of Shadow live video with warm rose-peach adaptive clock"><br>
      <sub><b>Gaming Mode</b> — live H.264 MP4 playback with adaptive glow typography.</sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/showcase/work-mode.png" alt="Lumina Tab Work mode featuring Glass Lantern Ginza 4K wallpaper with warm amber adaptive clock"><br>
      <sub><b>Work Mode</b> — 4K architectural photography paired with warm amber clock harmony.</sub>
    </td>
  </tr>
</table>

<br>

### Wallpaper Library & Unified Editor

Browse and search all 38 built-in scenes alongside your own uploads, manage collections and slideshows, and customize any wallpaper’s clock style, depth strength, colour, and position with live preview.

<table>
  <tr>
    <td width="50%" align="center">
      <img src="assets/showcase/wallpaper-library.png" alt="Lumina Tab Wallpaper Library with searchable 3-column grid and Regular, Work, and Gaming collections"><br>
      <sub><b>Wallpaper Library</b> — searchable 3-column grid, capability badges, and independent collections.</sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/showcase/clock-customization.png" alt="Unified Wallpaper Editor showing live Depth Clock preview and single-row adaptive colour swatches"><br>
      <sub><b>Unified Wallpaper Editor</b> — tune Depth strength, colour, readability, and placement live.</sub>
    </td>
  </tr>
</table>

<br>

### Apps, Widgets & Settings

<table>
  <tr>
    <td width="50%" align="center">
      <img src="assets/showcase/apps-and-widgets.png" alt="Apps and Widgets picker showing dynamic Adding Apps to Regular heading, category chips, and Custom app shortcut"><br>
      <sub><b>Apps &amp; Widgets Picker</b> — dynamic mode heading, category filters, and <b>+ Custom app</b> shortcut.</sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/showcase/settings.png" alt="Settings Clock section showing Auto, Depth, and Normal styles, single-row swatches, and contextual info popovers"><br>
      <sub><b>Clock Settings</b> — single-row swatches, contextual ⓘ popovers, and clean readability controls.</sub>
    </td>
  </tr>
</table>

<div align="center">
  <br>
  <img src="assets/showcase/about-and-updater.png" width="760" alt="Settings About section showing Update status, Unpacked GitHub channel, and optional one-click folder setup">
  <br>
  <sub><b>About &amp; Opt-In Folder Updater</b> — daily GitHub Releases check, honest unpacked-install status, and optional folder-based updates.</sub>
</div>

---

## Installation (Chrome / Chromium)

Lumina Tab is distributed as an unpacked **Manifest V3** extension (compatible with Chrome, Edge, Brave, Arc, Opera, and Vivaldi).

1. Download **[`Lumina-Tab-v1.2.0.zip`](https://github.com/siddiqui-furqan/lumina-tab/releases/latest/download/Lumina-Tab-v1.2.0.zip)** from the [v1.2.0 release](https://github.com/siddiqui-furqan/lumina-tab/releases/tag/v1.2.0).
2. Extract the ZIP to a permanent folder on your computer (so `manifest.json` sits directly inside that folder).
3. Open `chrome://extensions` and turn on **Developer mode**.
4. Click **Load unpacked** and select the extracted folder.
5. Open a new tab and select **Keep it** if Chrome asks to confirm your New Tab page.

---

## Customization, Backups & Updates

- **Modes & Isolation**: Create as many modes as you need from **Settings → Modes**. Toggle **Separate setups** to isolate docks, widgets, and preferences per mode.
- **Widgets & Presets**: Built-in presets (*Minimal*, *Focus*, *Productivity*, *Dashboard*, *Personal*) and saved presets show a preview and require explicit confirmation before replacing existing widgets, with undo support.
- **Backup & Restore**: Open **Settings → Backup** to export or restore a portable **ZIP v2** archive containing settings, modes, apps, widgets, notes, presets, custom icons, and IndexedDB wallpapers. Connected service credentials and transient caches are excluded automatically.
- **Updating Unpacked Installs**: Chrome does not silently auto-update unpacked extensions. Lumina Tab checks public GitHub Releases once a day and offers:
  - **Opt-in folder updates** (*Update now*): choose your unpacked Lumina Tab folder once; updates download from `siddiqui-furqan/lumina-tab`, verify SHA-256 when published, validate archive structure, back up replaced files in IndexedDB, write `manifest.json` last, and roll back automatically on failure. Click **Reload** in `chrome://extensions` (or **Reload now**) to activate the new version.
  - **Manual ZIP updates**: download the new ZIP, extract it over your existing folder, and click **Reload** in `chrome://extensions`.

Your settings, modes, dock apps, widgets, notes, and wallpapers stay stored in Chrome.

---

## Project Origins & Acknowledgements

**Lumina Tab** originated from **BetterTab** by [Rahul](https://github.com/rahul-codes-insta), originally released under the MIT License. BetterTab’s clean foundation served as the starting point for this repository.

Since then, Lumina Tab has undergone substantial independent development — including its unified wallpaper catalog and capability engine, adaptive wallpaper-aware clock gradients, live video/animated/sandboxed-HTML wallpaper support, category-based Apps & Widgets picker, non-destructive icon fitting, safe widget preset confirmation/undo workflows, ZIP v2 backup/restore with rollback, and opt-in SHA-256-verifying folder updater with recovery journaling.

Lumina Tab is **independently maintained** and is **not** an official BetterTab release. All original upstream copyright and permission notices are preserved verbatim in [LICENSE](LICENSE).

### Licences & Third-Party Notices

Third-party code, fonts, and media remain governed by their respective licences and are documented transparently in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), including [ONNX Runtime Web](vendor/ort/NOTICE.txt) and [Work Collection Wikimedia Commons attributions](assets/wallpapers/work/ATTRIBUTIONS.md).

---

## Support & Issues

Found a bug or have feedback? Open an issue on the [Lumina Tab GitHub Issue Tracker](https://github.com/siddiqui-furqan/lumina-tab/issues).
