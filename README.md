# Chess Arrows+

A browser extension (Firefox, Chrome, Edge, Brave, Opera, Vivaldi and other Chromium browsers) that numbers the arrows you draw on chess.com boards in the
order you drew them, with customisable colours, thickness and number styling.

## Features

- Numbers every arrow in drawing order
- Number position (start / middle / head), size, weight, font and background shape
- Custom arrow colour, optional gradient by arrow count, adjustable arrow thickness
- Hold **CTRL** while drawing for alternative arrows (inverted colours); they are
  remembered per position, across moves and when the board is flipped
- Turn everything off with one switch to get chess.com's default arrows back

## Install

Download the zip for your browser from the
[Releases](https://github.com/herbivoric/Chess-Arrows-Plus/releases) page, or build it yourself with `./build.sh`
(outputs to `dist/`).

**Firefox (128 or newer):** open `about:debugging#/runtime/this-firefox`, click
**Load Temporary Add-on...** and select `manifest.json`. For a permanent install use the signed `.xpi`.

**Chrome, Edge, Brave, Opera, Vivaldi, Arc:** unzip `chess-arrows-plus-chromium.zip`, open
`chrome://extensions` (or `edge://extensions`), enable **Developer mode**, click **Load unpacked** and select the
unzipped folder. (Loading the repo folder directly also works but shows a harmless warning about a Firefox-only key.)

**Safari:** not supported directly; Apple's converter (`xcrun safari-web-extension-converter`) can wrap this folder.

## Usage

Draw arrows on a chess.com board with the right mouse button as usual. Click the
extension icon to change colours, number style and arrow thickness.

## Project structure

| File | Purpose |
| --- | --- |
| `manifest.json` | Extension manifest (Manifest V3) |
| `build.sh` | Builds the Firefox and Chromium zips into `dist/` |
| `content.js` | Reads and restyles the arrows on chess.com boards |
| `shared.js` | Default settings and shared colour / badge helpers |
| `popup.html`, `popup.css`, `popup.js` | Settings popup |
| `fonts/`, `icons/` | Bundled fonts and icons |

## License

Code: [MIT](LICENSE). Bundled fonts: SIL Open Font License 1.1, see
[LICENSES.md](LICENSES.md).

Not affiliated with or endorsed by Chess.com.
