<p align="center"><img src="assets/lumina-logo.svg" width="112" height="112" alt="Lumina Tab logo"></p>

<h1 align="center">Lumina Tab</h1>

<p align="center"><b>A new tab that feels like a quiet place, not another to-do list.</b></p>

<p align="center">A TV-style new tab page: a large clock sitting behind the hills, a dock of your apps, and widgets you can arrange however you like.</p>

---

## Features

- **Clock behind the scene.** The clock sits behind the mountains in the wallpaper, so it feels part of the picture. Drag it where you want it. With *Move widgets freely* off, it snaps to the same grid as your widgets.
- **Modes.** Chill and Work each have their own apps, wallpaper, clock and widgets. Rename them and choose an icon for each.
- **Dock.** Add apps with **+**, or drag a website link or tab onto the dock. Reorder them by dragging, and right-click for options.
- **Widgets.** Weather, calendar, notes, a focus timer, world clock, GitHub contributions, Pinterest, a Gmail account list, bookmark folders (with your open tab groups marked on them). Each has its own size, layout and appearance settings.
- **Wallpapers.** Use the built-in pictures, or add your own from your device or a public link, then frame it (drag to position, zoom to crop).
- **3D Wallpaper Engine.** Turn a photo into a wallpaper where the clock sits behind its foreground, using a depth model you download once.
- **Icons.** Pick from a library of icons for modes, widgets and dock shortcuts, or use your own picture.
- **Keep watching.** Continue Prime Video, Netflix or JioHotstar where you left off (stored only on your computer, and you can turn it off).
- **Night mode, search, and notes.**

## Install

Lumina Tab is loaded as an unpacked Chrome extension.

1. Download the latest `LuminaTab-vX.Y.Z.zip` from the [Releases page](https://github.com/siddiqui-furqan/lumina-tab/releases), and unzip it somewhere it can stay (for example your Documents folder). Or clone the repository from <https://github.com/siddiqui-furqan/lumina-tab>.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the folder that contains `manifest.json`.
4. Open a new tab. If Chrome asks whether to keep the changed new tab page, choose **Keep it**.

Edge, Brave, Arc, Opera and Vivaldi work the same way (`edge://extensions`, `brave://extensions`, and so on).

## Updating

Lumina Tab checks your GitHub releases once a day and shows a small notice in the corner of the new tab when a newer version is out. To update, unzip the new release over your Lumina Tab folder, then press the reload button on its card in `chrome://extensions`. Your settings, modes, wallpapers and notes are kept, because they are stored in the browser.

See [PUBLISHING.md](PUBLISHING.md) for how new versions are released.

## Configuration

Right-click the background or a widget, or open **Settings** from the dock. Main areas:

- **Clock**: position, size, weight, colour, 12- or 24-hour time, and the small top-bar clock.
- **Modes**: switch the mode switcher on or off, separate setups per mode, rename modes and choose their icons.
- **Widgets**: *Move widgets freely* decides whether widgets and the clock snap to the grid. Each widget's gear menu has its own settings.
- **Wallpaper**: choose a picture, add your own, or use the 3D Wallpaper Engine.
- **About**: the tab title and tab icon, and update checks.
- **Backup**: export your settings and apps to a file, and import them again.

## Privacy

Lumina Tab has no backend. It doesn't collect analytics, doesn't use cookies and doesn't send your data anywhere.

- **Your settings, apps, notes, widgets and wallpapers** are stored in your browser (`chrome.storage` and IndexedDB).
- **Keep watching** reads only the title, episode, poster and progress from the video player on Prime Video, Netflix and JioHotstar, and saves them on this computer.
- **Gmail accounts** reads Gmail's own inbox feed with your browser's existing sign-in, to learn which email address is at each account number. The list stays on this computer.
- **Update check:** once a day Lumina Tab asks GitHub for the latest release. It sends nothing about you.
- **Network requests** are made only for what you use: app icons (from the sites themselves), weather from [Open-Meteo](https://open-meteo.com/), the depth model from Hugging Face when you choose to download it, and the services you connect in widgets.
- **Bookmarks and tab groups** are read from your browser only, and tab addresses are never stored or sent anywhere.

## Permissions

| Permission | Why |
| --- | --- |
| `storage`, `unlimitedStorage` | Saves your settings, apps, wallpapers and widget data |
| `favicon` | Shows the icons of the sites you add |
| `geolocation` | Weather for your location (optional) |
| `bookmarks` | Reads your Bookmarks bar folders for the Bookmark folders widget |
| `tabs`, `tabGroups` | Marks open tab groups on the Bookmark folders widget, and opens or switches to them |
| `<all_urls>` (host access) | Fetches icons and page details for the apps you add, from their own sites |

## Development

There is no build step. Lumina Tab is plain HTML, CSS and JavaScript modules.

1. Clone the repository.
2. Load it with **Load unpacked** (see [Install](#install)).
3. After a change, press the reload button on the extension card, then open a new tab.

Useful checks before you commit:

```sh
node --check js/app.js   # repeat for the other modules you changed
```

The main files are `newtab.html` (page), `styles.css` (look), `js/app.js` (modes, dock, clock, wallpaper, settings), `js/widgets.js` (the floating widget layer), and `js/bookmark-widgets.js` (Bookmark folders).

## Contributing

Contributions of every size are welcome: a bug report, a fix, a new widget, a wallpaper, or an idea.

1. Fork this repository and clone your fork.
2. Load it in Chrome with **Load unpacked** (see [Install](#install)).
3. Make a change, check it in a new tab, and open a pull request.

## Credits and licence

Lumina Tab is a rebranded and extended version of **BetterTab** by [Rahul](https://github.com/rahul-codes-insta), released under the MIT License. The original project and its licence are preserved in [LICENSE](LICENSE). Thanks to the original author for the foundation this is built on.

Lumina Tab is released under the [MIT License](LICENSE).
