# ASCII Studio

[![License: MIT](https://img.shields.io/badge/License-MIT-ffa3c3)](LICENSE)

Turn photos, videos, and live camera feeds into ASCII art in your **phone or desktop browser**. Choose black and white or full color, fine-tune the characters as you watch, then copy a frame or export a video.

**[Launch ASCII Studio](https://aashu-p.github.io/ASCII-ART/)** · [Use on your phone](#use-on-your-phone) · [Keyboard shortcuts](#keyboard-shortcuts) · [Run locally](#run-locally) · [Report a bug](https://github.com/Aashu-P/ASCII-ART/issues)

[![ASCII Studio opening screen with a pink cherry blossom tree drawn in text, animated cats around the terminal, and prompts to upload a file or open a camera](assets/preview.png)](https://aashu-p.github.io/ASCII-ART/)

## Use on your phone

Open [ASCII Studio](https://aashu-p.github.io/ASCII-ART/) directly in your phone’s browser. You don’t need to install an app, connect to a computer, or use a keyboard.

1. Tap **Upload image or video** to choose from your library, or tap **Open camera** and allow camera access for live ASCII.
2. Tap **Settings**, then tap the current preset to switch between **Original** and **Colored**. Drag the sliders to adjust the preview.
3. Close Settings and tap **Export** to save your artwork. Video recording options depend on your browser.

## Use on desktop

1. **Choose a source.** Drop an image or video onto the [live app](https://aashu-p.github.io/ASCII-ART/), press **U** to browse, or press **C** to use a camera.
2. **Choose a look.** The default **Original** preset draws white characters on black. Press **P**, then **2** for **Colored**.
3. **Adjust the detail.** Open **Settings** with **S**. Increase **Columns** for finer features or lower it for larger, more legible characters. Adjust **Gamma** to bring out detail in shadows.
4. **Save the result.** Press **E** or tap **Export**. Pause a video first if you want a specific frame.

**Your media stays on your device.** The browser processes files and camera frames locally. ASCII Studio never requests microphone access. Playback and recordings are silent.

## Export formats

| Output | Best for |
| --- | --- |
| Clipboard or TXT | Pasting plain characters into a code block or monospace editor |
| ANSI | Preserving color in a terminal that supports ANSI escape sequences |
| PNG | Sharing the rendered frame with its exact colors and typography |
| WebM or MP4 | Saving a full video or recording a live camera session, depending on browser support |

Video export starts at the beginning of the clip and runs in real time. Keep the tab visible until the download is ready. For a camera recording, press **E** again to stop and save. The terminal frame and background animations stay out of the export.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| **U** | Open an image or video |
| **C** | Open the camera, then press again to switch cameras or stop |
| **P**, then **1** or **2** | Apply Original or Colored |
| **S** | Open or close settings |
| **Space** | Pause or resume playback, or capture another camera still at zero FPS |
| **←** / **→** | Seek backward or forward two seconds |
| **E** | Open the export menu |
| **Esc** | Cancel recording, close the current menu, or return home |
| **F** / **M** | Maximize or minimize the desktop terminal. Repeat to restore |
| **Shift + arrows** / **Alt + arrows** | Move or resize the desktop terminal |
| **?** | Show help |

## Rendering tips

- **Detail and speed** — Both presets start at 192 columns and 24 FPS. If playback stutters, reduce columns first. Set FPS to zero to work on a still frame.
- **Proportions** — Adjust vertical scaling if faces look stretched. Font size changes the exported image dimensions. Line height and letter spacing adjust the gaps between characters.
- **Tone and texture** — Change brightness, contrast, gamma, or RGB luminance weights. Try Sobel edges to emphasize outlines, Bayer dithering for a regular pattern, or Floyd–Steinberg for smoother gradients.
- **Characters and color** — Enter characters from dense to sparse, ending with a space for empty cells. Colored also offers an ANSI 256 palette under **Characters & color**.

> **Camera access** requires HTTPS or localhost and browser permission. Freezing a frame keeps the camera connected. Choose **C → Stop camera** or return home to release it.

## Run locally

The app uses HTML, CSS, JavaScript modules, and Canvas. There is no build step. With Git and Python 3 installed, run the following commands.

```sh
git clone https://github.com/Aashu-P/ASCII-ART.git
cd ASCII-ART
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

On Windows, use `py` in place of `python3`. Alternatively, run `py -m venv .venv` once and double-click [start.bat](start.bat) to launch the server.

Open [http://localhost:8000](http://localhost:8000). Press **Ctrl+C** in the server terminal to stop it.

### Deploy your own copy

The [docs/](docs/) directory is the complete site, including fonts. Serve it from any HTTPS static host. For GitHub Pages, open **Settings → Pages**, select **Deploy from a branch**, choose your branch and **/docs**, then save.

## Development

| Module | Responsibility |
| --- | --- |
| [Renderer](docs/renderer.js) | Samples frames, maps luminance to characters, draws the canvas, and generates text and ANSI output |
| [Media](docs/media.js) | Manages files, camera streams, playback, and video recording |
| [Presets](docs/presets.js) and [settings](docs/settings.js) | Define rendering defaults and interactive controls |
| [App](docs/app.js) | Connects the terminal, shortcuts, renderer, and exports |

### Run the browser tests

Install Google Chrome and create a Python virtual environment. The tests use Playwright with two simulated cameras. Supply your own short, seekable video with visible motion. Additional clips and photos are optional.

**macOS and Linux**

```sh
python3 -m venv .venv
.venv/bin/python -m pip install playwright
.venv/bin/python verify.py --clips path/to/clip.mp4
```

**Windows PowerShell**

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install playwright
.\.venv\Scripts\python.exe verify.py --clips path\to\clip.mp4
```

The [test suite](verify.py) starts a temporary local server and checks playback, rendering, downloads, camera handling, and mobile touch controls. Screenshots and sample exports go into the Git-ignored `artifacts/` directory.

## Contributing

[Open an issue](https://github.com/Aashu-P/ASCII-ART/issues) with your browser, device, steps to reproduce, and expected result. For rendering bugs, include the preset and column count. Share only media you are comfortable making public.

For a pull request, describe the change and how you tested it. Include before-and-after screenshots for visual changes.

## Fonts and credits

ASCII Studio bundles Fira Code, IBM Plex Mono, JetBrains Mono, and Space Mono from [Fontsource](https://fontsource.org/). Each font’s license is included in [docs/fonts/](docs/fonts/).

## License

ASCII Studio is licensed under the [MIT License](LICENSE). Copyright © 2026 Aashutosh Panchal.

The bundled fonts retain their [individual licenses](docs/fonts/).

