Lumina Tab **v1.0.1** is a focused security, reliability, and compatibility update. It hardens ZIP backup parsing and update checks, prevents unwanted Gmail sign-in prompts, fixes Pinterest OAuth sign-in, and expands regional Prime Video support—while keeping all existing profiles, Separate setups, dock layouts, presets, and storage formats fully compatible.

## Highlights

- **Hardened backups & recovery:** Bounded ZIP unpacking (`unzip.js`), stricter backup validation, and a startup recovery screen instead of a blank new tab if setup data is ever damaged.
- **Smoother Gmail & working Pinterest:** Background Gmail feed checks stop browser HTTP Basic Auth popups, scan past account gaps, and preserve your list offline; Pinterest sign-in now has the required `identity` permission.
- **Broader Prime Video coverage:** Added 7 regional Amazon storefronts and fixed non-ASCII (including Japanese) title matching and artwork isolation.

---

## What’s Changed

### Security and Reliability
- **ZIP parser hardening:** Added header/offset bounds checks, entry count (`2000`) and total size (`200 MB`) limits, stored-entry size verification, and streaming inflate limits to protect against malformed archives and zip bombs.
- **Backup validation & restore safeguards:** Applied transient-key filtering consistently to ZIP v2 restores and added strict structure validation for profiles, shared setups, dock apps, widgets, notes, and custom icons while preserving transactional rollback.
- **Startup recovery screen:** Added a recovery dialog when startup fails so you can **Save a copy** of your storage data or **Start fresh** without losing notes or wallpapers.
- **Unknown widget protection:** Safely ignores unknown or retired widget types (and prototype-property names) in both per-profile and shared setups.
- **CSP sanitization for icon & SVG loading:** Sanitizes remote HTML `<head>` metadata and remote `.svg` favicons before parsing/decoding so third-party inline event handlers (`onload`, `onerror`, etc.) never trigger Content Security Policy violations.
- **Update check hardening:** Validated GitHub release download and notes URLs against `siddiqui-furqan/lumina-tab` and rejected invalid or future-dated cached update timestamps.

### Gmail, Dock Icons, and Pinterest
- **Background Gmail feed handling:** Added `js/background.js` and a `declarativeNetRequestWithHostAccess` session rule to strip `WWW-Authenticate` headers on Gmail Atom feed checks, preventing native browser auth popups over the new tab.
- **Better account discovery & caching:** Scans past up to two empty or expired account slots, distinguishes network errors from empty slots to preserve cached accounts offline, throttles checks to once per minute across tabs, syncs updates across open tabs, and adds a subtle hover-only refresh button.
- **Gmail dock icon fix:** Uses Gmail's official name/favicon when adding `https://mail.google.com/` to the dock instead of falling back to the generic Google icon.
- **Icon identity & dock/picker consistency:** Prioritizes official PWA/Apple touch icons ahead of App Store artwork, enforces strict product-identity matching (preventing sub-product mismatches such as *Notion Calendar* for *Notion* or *Claude Duet* for *Claude*, and rejecting unverified apps like *BuckBuddy*), and aligns the `+` picker icon cache with `ICON_PIPELINE` so dock and picker icons stay identical.
- **`+` picker search bar:** Added live search across Chill/Work app picks and widgets with clear button and empty states.
- **Pinterest sign-in:** Added the `"identity"` permission in `manifest.json` so `chrome.identity.launchWebAuthFlow` works for Pinterest OAuth.

### Prime Video
- **Regional storefronts:** Added `amazon.ca`, `amazon.com.au`, `amazon.com.mx`, `amazon.co.jp`, `amazon.fr`, `amazon.es`, and `amazon.it` under `/gp/video/*`.
- **Non-ASCII title matching:** Improved title normalization for Japanese and other non-ASCII titles and prevented empty normalized keys from colliding in the session artwork cache.

### Documentation
- Redesigned `README.md` with clearer installation steps, backup & restore details, permissions documentation, and troubleshooting guidance.

---

## Updating from v1.0.0

1. Download **`Lumina-Tab-v1.0.1.zip`** below.
2. Extract its contents over your existing Lumina Tab folder (keeping `manifest.json` at the folder root).
3. Open `chrome://extensions` and click **Reload** (`↻`) on Lumina Tab.

Your settings, modes, dock apps, widgets, presets, notes, and wallpapers stay intact.

---

## Download & Checksum

- **Extension package:** `Lumina-Tab-v1.0.1.zip`
- **SHA-256:** ``ca0293996379a3d6bf94b8f1cc37cb4b19c01e80fd4d4e337a8c215656092958``

Released under the [MIT License](LICENSE).
