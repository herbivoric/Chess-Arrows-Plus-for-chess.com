# Chess Arrows+ (chess.com)      <img width="64" height="64" alt="chessarrows" src="https://github.com/user-attachments/assets/de97de25-c381-4e74-bf6f-fd700d36a6fc" />

>***NOTE:***
>*For now has [Edge](https://microsoftedge.microsoft.com/addons/detail/chess-arrows/dddhpeehbldiheoijbjdbdaooooofcmm) and [Firefox](https://addons.mozilla.org/firefox/addon/chess-arrows/) links so for the other browsers download is manual, is going to be released to other markets very soon*


A browser extension (Firefox, Chrome, Edge, Brave, Opera, Vivaldi and other Chromium browsers) that numbers the arrows you draw on chess.com boards in the
order you drew them, with customisable colours, thickness and number styling.


## Features

- Numbers every arrow in drawing order
- Number position (start / middle / head), size, weight, font and background shape
- Custom arrow colour, optional gradient by arrow count
- Adjustable arrow thickness
- Hold **CTRL** while drawing for alternative arrows (inverted colours)
- Toggles for numbers, arrow/number colours, gradients and the whole extension
<img width="406.5" height="408.5" alt="pasted-image-1797092622103" src="https://github.com/user-attachments/assets/66bb8262-4d43-4b70-b0ed-84217572f452" />
<img width="405" height="405" alt="image" src="https://github.com/user-attachments/assets/e9925a1f-ae0a-43ed-af2a-d39b44bcff22" />
<img width="329" height="599" alt="image" src="https://github.com/user-attachments/assets/8c620ba7-dcf2-4cd0-9591-6c4c2fc660eb" />
<img width="323" height="590" alt="pasted-image-1797092829797" src="https://github.com/user-attachments/assets/6ab3e64c-7591-488b-87cd-e83768c89a52" />






## Install
 - ***[Microsoft Edge](https://microsoftedge.microsoft.com/addons/detail/chess-arrows/dddhpeehbldiheoijbjdbdaooooofcmm) link***
 - ***[Firefox](https://addons.mozilla.org/firefox/addon/chess-arrows/) link***
>🡓 But for the other browsers 🡓

Download the zip for your browser from the
[Releases](https://github.com/herbivoric/Chess-Arrows-Plus/releases) page, or build it yourself with `./build.sh`
(outputs to `dist/`).

**Firefox (128 or newer):** open `about:debugging#/runtime/this-firefox`(paste in search bar), click
**Load Temporary Add-on...** and select `manifest.json`. ~~For a permanent install use the signed `.xpi`.~~

**Chrome, Edge, Brave, Opera, Vivaldi, Arc:** unzip `chess-arrows-plus-chromium.zip`, open
`chrome://extensions` (or `edge://extensions`), enable **Developer mode**, click **Load unpacked** and select the
unzipped folder. (Loading the repo folder directly also works but shows a harmless warning about a Firefox-only key.)

**Safari:** not supported directly; Apple's converter (`xcrun safari-web-extension-converter`) can wrap this folder.

## Usage
<img width="128" height="128" alt="chessarrows" src="https://github.com/user-attachments/assets/46078879-c591-4bee-8ea2-e3f520e81fd8" /> 

Draw arrows on a chess.com board with the right mouse button as usual, hold *Control* key while drawing for alternative arrows. Click the
extension icon to change colours, number style and arrow thickness

Useful for teachers, demonstrations, coordination, planning out your moves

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
