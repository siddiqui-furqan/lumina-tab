# Publishing Lumina Tab updates

Lumina Tab is loaded in Chrome with **Load unpacked**. Chrome does not update an unpacked extension
from GitHub: pushing commits changes nothing on a computer that already has it installed. Chrome
only updates itself automatically for extensions from the **Chrome Web Store**, or from a
self-hosted update manifest with a signed CRX file, which is more maintenance than this project needs.

So updates work like this:

1. The new tab checks your GitHub releases once a day (`js/updates.js`) and shows a notice when a
   newer version exists, with a link to the release.
2. You install the new version by replacing the folder, then pressing the reload button on the
   extension card in `chrome://extensions`.

## Set your repository once

The repository is set in `REPO` in `js/updates.js`: `siddiqui-furqan/lumina-tab`
(<https://github.com/siddiqui-furqan/lumina-tab>). It's the only place the repository is named in the
code, and the release workflow uses the same repository. If you ever move it, change that one line.

## Publish a new version

1. Change `"version"` in `manifest.json`, for example `1.1.0`.
2. Commit and push to your repository.
3. On GitHub, create a release with the tag `v1.1.0` (the same number as the manifest).
4. The **Release Lumina Tab** workflow (`.github/workflows/release.yml`) checks the tag matches
   `manifest.json`, builds `LuminaTab-v1.1.0.zip`, and attaches it to the release.

If the tag and manifest version differ, the workflow fails on purpose, so a mismatched release is never published.

## Install an update

1. Download `LuminaTab-v1.1.0.zip` from the release and unzip it over your Lumina Tab folder.
2. Open `chrome://extensions` and press the reload button on Lumina Tab.

Your settings, modes, wallpapers and notes are stored in the browser, so they are kept.

## Secrets

The workflow uses only the built-in `GITHUB_TOKEN`. Nothing private is stored in the repository.
