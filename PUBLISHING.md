# Publishing Lumina Tab Releases

Lumina Tab is distributed as an unpacked Manifest V3 Chrome extension. Chrome only auto-updates extensions published on the Chrome Web Store, so unpacked installations notify users of new GitHub Releases and are updated by extracting the new package over the extension folder.

## Repository Configuration

The GitHub repository slug is configured in `REPO` in `js/updates.js`:

```js
export const REPO = 'siddiqui-furqan/lumina-tab';
```

Both the in-app update checker (`https://api.github.com/repos/siddiqui-furqan/lumina-tab/releases?per_page=10`) and the **Settings → About → Releases** links use this constant.

## Release Workflow

The **Release Lumina Tab** GitHub Actions workflow (`.github/workflows/release.yml`) runs automatically on:
- Git tag pushes matching `v*` (for example `v1.0.0`), and
- GitHub Release publication (`release: [published]`), plus manual `workflow_dispatch` dry runs.

Before publishing, the workflow:
1. Verifies the release tag matches `version` in `manifest.json`.
2. Runs `node --check` on every file in `js/*.js`.
3. Packages all runtime files (`manifest.json`, `newtab.html`, `styles.css`, `engine.html`, `engine.css`, `LICENSE`, `js/`, `assets/`, `vendor/`) into `dist/Lumina-Tab-v<version>.zip`, excluding `.git`, `.github`, `tests`, `node_modules`, and markdown/temp files.
4. Verifies archive integrity (`unzip -t`) and required root/runtime files for Chrome's **Load unpacked**.
5. Attaches `Lumina-Tab-v<version>.zip` to the GitHub Release using the built-in `GITHUB_TOKEN`.

## Steps to Publish a New Version

1. Update `"version"` in `manifest.json` (for example `"1.1.0"`).
2. Commit and push your changes to `main`.
3. Tag and push (`git tag v1.1.0 && git push origin v1.1.0`), or create a Release in the GitHub UI with tag `v1.1.0`.
4. Confirm the workflow passes and `Lumina-Tab-v1.1.0.zip` is attached to the release.

## Installing an Update

1. Download `Lumina-Tab-v<version>.zip` from the release notice or [GitHub Releases](https://github.com/siddiqui-furqan/lumina-tab/releases).
2. Extract it over your existing Lumina Tab directory (`manifest.json` must remain at the folder root).
3. Open `chrome://extensions` and click **Reload** (`↻`) on Lumina Tab.
