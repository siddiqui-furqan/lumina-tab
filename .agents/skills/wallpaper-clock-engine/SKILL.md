---
name: wallpaper-clock-engine
description: Standards and checks for Lumina Tab wallpaper metadata, Depth/Normal clock compositing, live video/animated/HTML wallpapers, and adaptive clock contrast.
---

# Wallpaper & Clock Engine Skill

## Authoritative Files
- `js/wallpaper-catalog.js` — Single source of truth for built-in wallpaper definitions, capabilities, and reviewed presets.
- `js/clock-contrast.js` — Pure WCAG luminance, variance, clock-band estimation, and LRU `ContrastCache`.
- `js/live-wallpaper.js` — File validation, animated WebP detection, and strict HTML wallpaper CSP sandboxing.
- `js/wallstore.js` — IndexedDB wallpaper storage & ONNX model cache.
- `js/engine.js` / `engine.html` / `engine.css` — Local Depth Anything V2 Small depth-cutout creator.
- `js/app.js` — Renderer, `applyWallpaper`, `applyClockTop`, `readWallBrightness`, `wallEditorDialog`.

## Required Rules
1. Every built-in wallpaper must declare `capabilities`, `preset`, `recommendedClockStyle`, `supportedClockStyles`, `recommendedTextColor`, and `recommendedTextTreatment` in `js/wallpaper-catalog.js`.
2. Custom wallpapers must use `buildCustomWallpaperMeta(rec)` and never claim depth unless `kind === 'photo' && !!(rec.fg || rec.mask)`.
3. In `clock-normal` mode, `.wall-fg` must have `opacity: 0 !important; pointer-events: none;` to eliminate ghosting and redundant GPU compositing.
4. `applyClockTop()` must read dimensions from the *active* media element (`wallVideo.videoWidth/videoHeight` for video, `wallBg.naturalWidth/naturalHeight` for photos/animated).
5. `readWallBrightness()` must sample the actual estimated clock band (`estimateClockBand()`), cache by quantized geometry (`contrastCacheKey()`), and never run per-frame during video playback.
6. Manual clock colors (`white`, `dark`, `w0–w4`, `custom`) must always override `auto` mode.
7. All HTML wallpapers must run inside `sandbox="allow-scripts"` (no `allow-same-origin`) with strict `HTML_WALLPAPER_CSP`.

## Verification Checklist
- [ ] Depth/Normal switching updates `.time` / `.wall-fg` stacking cleanly with zero flicker.
- [ ] Unsupported wallpapers disable the Depth button and display `depthReason`.
- [ ] Switching between static, depth, video, and custom wallpapers cleans up `blob:` URLs and stops inactive video/HTML layers.
- [ ] `Reset to wallpaper default` restores the reviewed preset from `js/wallpaper-catalog.js`.
