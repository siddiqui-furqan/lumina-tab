# Third-Party Notices & Asset Licensing Inventory

This document tracks the provenance, copyright holders, and licence status of third-party code, fonts, models, and bundled media shipped in **Lumina Tab**.

> **Important:** The root [LICENSE](LICENSE) (MIT License) applies to Lumina Tab's original software contributions and its MIT-licensed BetterTab foundation. Third-party assets and dependencies listed below remain governed by their own licences and are **not** assumed to be MIT-licensed. Items marked **Unverified / Action Needed** must be confirmed before claiming broad redistribution rights.

---

## 1. Software & Code Foundations

| Component | Author / Copyright Holder | Source | Licence | Redistribution | Notice Location | Status |
|---|---|---|---|---|---|---|
| **BetterTab** (original upstream extension foundation) | Rahul Codes (`rahul-codes-insta`) | https://github.com/rahul-codes-insta/better-tab | MIT License | Permitted (retain notice) | [LICENSE](LICENSE) | Verified |
| **Lumina Tab** (subsequent independent development, engines, catalog, backup v2, updater, UI/UX) | Furqan Siddiqui (`siddiqui-furqan`) | https://github.com/siddiqui-furqan/lumina-tab | MIT License | Permitted (retain notice) | [LICENSE](LICENSE) | Verified |
| **ONNX Runtime Web 1.31.1** (`vendor/ort/`) | Microsoft Corporation | https://github.com/microsoft/onnxruntime | MIT License | Permitted (retain notice) | [vendor/ort/NOTICE.txt](vendor/ort/NOTICE.txt) | Verified |

---

## 2. Bundled Fonts (`assets/fonts/`)

| Asset Files | Upstream Project | Licence (Upstream) | Attribution / Notice | Status |
|---|---|---|---|---|
| `inter-latin-400/500/600/wght-normal.woff2` | Inter (Rasmus Andersson) | SIL Open Font License 1.1 *(verify exact packaged distribution)* | Not currently bundled in `assets/fonts/` | **Action Needed** — verify source distribution & bundle `OFL-Inter.txt` |
| `oswald-latin-200/400/500/600/wght-normal.woff2` | Oswald (Vernon Adams et al.) | SIL Open Font License 1.1 *(verify exact packaged distribution)* | Not currently bundled in `assets/fonts/` | **Action Needed** — verify source distribution & bundle `OFL-Oswald.txt` |

---

## 3. Work Collection Wallpapers (`assets/wallpapers/work/`)

All 10 images are verified 4K (`3840×2160`) crops from Wikimedia Commons under **CC0**, **CC BY 2.0**, or **CC BY-SA 4.0** (not MIT). Full per-image author names, source URLs, and licences are maintained in [assets/wallpapers/work/ATTRIBUTIONS.md](assets/wallpapers/work/ATTRIBUTIONS.md), which is preserved inside release ZIP packages.

| Licence Group | Count | Attribution Required | Status |
|---|---|---|---|
| **CC0** (`work-desk-minimal`, `work-munich-office`, `work-rio-concrete`, `work-study-room`) | 4 | Optional (recorded) | Verified |
| **CC BY 2.0** (`work-arabella-facade`) | 1 | **Yes** | Verified |
| **CC BY-SA 4.0** (`work-hermes-ginza`, `work-leipzig-concrete`, `work-vasconcelos`, `work-amantaka-lib`, `work-copenhagen-arch`) | 5 | **Yes** (share-alike applies to adaptations of those images) | Verified |

---

## 4. Regular & Legacy Wallpaper Images (`assets/`)

| Asset Group | Files | Source | Licence / Terms | Redistribution Status |
|---|---|---|---|---|
| **8 Lumina Horizon scenes** | `lumina-cerro`, `lumina-solstice`, `lumina-lofoten`, `lumina-alpine-night`, `lumina-alps`, `lumina-tatra`, `lumina-kawah-ijen`, `lumina-stac-arch` (+ `-fg.webp`, `-thumb.jpg`) | [4kwallpapers.com](https://4kwallpapers.com/) | **Personal wallpaper use only** — platform terms state images remain copyrighted by their respective authors/uploaders; redistribution requires explicit author permission. **NOT covered by MIT.** | **FLAGGED (Unverified for redistribution)** — verify original author permission or replace with CC0/CC BY photography before public/store distribution |
| **4 Legacy scenes** | `wallpaper`, `wallpaper-dusk`, `wallpaper-glen`, `wallpaper-mist` (+ `-fg.webp`, `-thumb.jpg`) | Inherited from [BetterTab](https://github.com/rahul-codes-insta/better-tab) | Source provenance is BetterTab; individual photo authors/licences are **not documented** in upstream notices. | **FLAGGED (Unverified photo licences)** — verify upstream photo provenance before claiming MIT coverage |

---

## 5. Gaming Collection MP4 Loops (`assets/wallpapers/gaming/`)

All 16 videos were sourced from [DesktopHut](https://www.desktophut.com/) and optimized into silent H.264 `yuv420p` 30fps MP4 loops (`9` converted at `2560×1440` from HTML/WebGL packages + `7` optimized at `1920×1080`, totaling `40.97 MB`). Technical details are recorded in [assets/wallpapers/gaming/INVENTORY.json](assets/wallpapers/gaming/INVENTORY.json).

**DesktopHut platform terms:** Content is provided for **personal, non-commercial use**. Third-party/community wallpapers remain copyrighted by their respective creators and **may not be redistributed without explicit author permission** (several also depict third-party anime/comic character IP). **NOT covered by MIT.**

| Group | Count | Resolution | Source | Redistribution Status |
|---|---|---|---|---|
| **Converted WebGL/HTML loops** (`cursed-halo`, `gamma-rage`, `crimson-stare`, `king-curses`, `crimson-sorcerer`, `katana-ink`, `denim-katana`, `web-of-light`, `bushido-red-sun`) | 9 | `2560×1440` | [desktophut.com](https://www.desktophut.com/) | **FLAGGED (Unverified for redistribution)** — obtain permission or replace with openly licensed loops |
| **Optimized MP4 loops** (`crown-shadow`, `white-silk-samurai`, `heart-eye`, `starry-firefly`, `samurai-flowers`, `phantom-blade`, `minecraft-summer`) | 7 | `1920×1080` | [desktophut.com](https://www.desktophut.com/) | **FLAGGED (Unverified for redistribution)** — obtain permission or replace with openly licensed loops |
| **Excluded proprietary package** (`jzyvi4Hxna-samurai-time-and-media-widget-live-wallpaper`) | 1 (excluded) | N/A | Proprietary Wallpaper Engine `scene.pkg` (`100.32 MB`) | Not shipped (documented in `INVENTORY.json`) |

---

## 6. Brand & UI Icons

- **Lumina Tab logo & extension icons** (`assets/lumina-logo.svg`, `assets/icon16/32/48/128.png`, `assets/logo512.png`, `assets/notes-icon.svg`): Original/project UI artwork.
- **Website favicons & app logos fetched dynamically**: Retrieved at runtime from the target site's manifest/Apple touch icon/App Store listing/favicon endpoint; cached locally per user and **not** bundled in the repository.

---

## Recommended Next Actions Before Public Distribution

1. Confirm redistribution permission or substitute openly licensed media for the **16 Gaming MP4 loops** (especially third-party character IP).
2. Add verified `OFL-Inter.txt` and `OFL-Oswald.txt` licence files inside `assets/fonts/` matching the exact font package source.
3. Record exact source URLs & licences for the 8 `lumina-*.jpg` and 4 legacy `wallpaper*.jpg` scenes.
