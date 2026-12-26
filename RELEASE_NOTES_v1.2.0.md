# Lumina Tab v1.2.0

A major reliability, live wallpaper, collections, and UI/UX update for Lumina Tab.

## Highlights

- **Wallpaper reliability & IndexedDB resilience:** Hardened `js/wallstore.js` against stale/closed database handles after Chrome suspend or restart, protected active/ghost/video object URLs from premature revocation, added load/decode validation, `pageshow`/`visibilitychange` health checks, and clean fallback to `Alpine Night`.
- **Three default modes & collections:** Fresh installs ship with **Regular**, **Work**, and **Gaming** modes (all renameable and deletable like standard modes) paired with:
  - **Regular Collection (8 scenes):** *Cerro Torre*, *Desert Solstice*, *Lofoten Fjord*, *Alpine Night*, *Cloudline Alps*, *Tatra Dusk*, *Kawah Ijen*, and *Stac a’ Phris Arch* (classic scenes *Mountains*, *Dusk*, *Glen*, and *Mist* remain available in the library without legacy labels; internal IDs preserved).
  - **Work Collection (10 verified 4K scenes):** Optimized 3840×2160 architectural, workspace, and library photography sourced from freely licensed Wikimedia Commons originals (full attribution in `assets/wallpapers/work/ATTRIBUTIONS.md`).
  - **Gaming Collection (16 live video loops):** 7 optimized 1920×1080 30fps H.264 silent MP4 loops + **9 HTML/WebGL packages converted to seamless `2560×1440` 30fps H.264 `yuv420p` MP4 loops** (*Gamma Rage, Crimson Stare, King of Curses, Cursed Halo, Crimson Sorcerer, Katana Ink, Denim Katana, Web of Light, Bushido Red Sun*), reduced from `338.98 MB` to `40.97 MB` (**88% reduction**).
- **Live wallpapers & unified upload:** Supports static images (`JPG`/`PNG`/`WebP`/`AVIF`), animated `GIF`/`WebP`, `MP4`/`WebM` videos (with automatic JPEG poster extraction), and strictly sandboxed offline HTML wallpapers (`sandbox="allow-scripts"`, no `allow-same-origin`, strict CSP blocking network/frame/form/base-URI/object access). Only the active video plays; playback pauses when hidden and unloads cleanly when switching away.
- **Unambiguous selection model:** Selecting an individual wallpaper stops any collection slideshow; single-item collections act as static wallpapers; empty collections show clear empty-state UI without leaving a blank screen; deleting an active collection falls back safely.
- **Minimal settings (renamed & reversed):** Defaults to **OFF** (all settings visible). Turning **Minimal** ON hides slideshow controls, 3D Wallpaper Engine, and advanced options without resetting saved configuration. Existing installs migrate safely from the old *Advanced* setting.
- **Depth Clock vs Normal Clock:** Switchable per-wallpaper layering in **Settings → Clock** with graceful fallback and dynamic hint for wallpapers without a depth cut-out.
- **Settings, dock & hover polish:** Single-row `Settings · Mode: … · Minimal · ×` header, compact 3-column searchable Wallpaper Library with always-visible `+ Add` button, compact upload popover, removed duplicate wallpaper counts, unified `dockCtrl` state machine (`250ms` reveal, `1000ms` inactivity collapse), and immediate boot-time visibility restoration.
- **Idempotent existing-install migration:** Existing modes, names, apps, widgets, wallpapers, and collections remain untouched while missing `Regular`/`Work`/`Gaming` default collections and `Gaming` mode are added once (`v12DefaultsInstalled`).
- **About section cleanup:** Shows only the latest published GitHub release ZIP link.
- **ZIP v2 backup/restore:** Preserves custom live video, animated, and HTML wallpapers plus metadata and optional attribution fields while remaining compatible with v1.1.0 archives.

## Known Limitations

- One proprietary Wallpaper Engine archive (`jzyvi4Hxna-samurai-time-and-media-widget-live-wallpaper`, `100.32 MB` `scene.pkg` with no `index.html`; `1280×720` preview only) cannot be converted authentically without Wallpaper Engine and is excluded (documented in `assets/wallpapers/gaming/INVENTORY.json`).
- Interactive mouse-parallax and click-burst effects from the 9 original WebGL HTML packages are converted into seamless looping `2560×1440` MP4 videos.
- Built-in Depth Clock layering requires a foreground cut-out (`-fg.webp`); Work architectural photos, plain images, and Gaming video loops gracefully render the clock in front of the scene with an accurate hint.

## Attribution

Lumina Tab is built upon **BetterTab** (MIT License). All original notices are preserved in [LICENSE](LICENSE).
