# ASCII Studio

Turn a local image, video, or live camera into ASCII art. Media stays in the browser. The site plays no sound and never asks for microphone access.

## Run locally

On Windows, double-click **start.bat** in this project and open [localhost:8000](http://localhost:8000). Stop the server with Ctrl+C. To start from PowerShell, run

```powershell
.\.venv\Scripts\python.exe -m http.server 8000 --bind 127.0.0.1 --directory docs
```

A new checkout needs a local virtual environment. Create one with `py -m venv .venv`. The app only needs Python’s static file server locally. Everything else runs in the browser. Keep the virtual environment, test clips and screenshots out of the published folder.

## Use the terminal

| Key | Action |
| --- | --- |
| U | Select an image or video. Dropping one file also works. |
| C | Open a camera. Press again to pick another camera or stop it. |
| S | Open settings. Edit numbers directly or adjust the sliders. |
| P then 1 or 2 | Choose Original (black and white) or Colored. Both use the same grid and support motion. |
| Space | Pause or resume. At zero FPS, recapture a camera still. |
| Left / Right | Seek two seconds in a video. |
| E | Copy text or save TXT, ANSI, PNG or silent video. |
| Esc | Cancel a recording, dismiss a menu, or stop the source and return to the tree. |
| F / M | Maximize or minimize the desktop terminal. Repeat to restore. |
| Shift / Alt + arrows | Move / resize the desktop terminal. |
| ? | Show help. |

On mobile, tap the prompts. Open Settings to select a preset or change the source. For a desktop linked phone camera, use **C** again after granting permission and select the Windows Virtual Camera. A frozen camera stays connected for recapture. Stop it with **C → Stop camera** or return home.

Use Tab and Shift+Tab to move among controls. Arrow keys adjust sliders, and Enter opens a section or activates a button. The terminal responds to shortcuts and does not execute shell commands.

### Rendering

- Columns determine detail. Vertical scaling sets the row count relative to the source aspect ratio. The preview fits the terminal. Font size changes the rendered pixel dimensions, while line height and letter spacing change the shape of the grid.
- Ramps run from dense to sparse. Preserve the final space for an empty cell. Each character also varies in brightness to bring out subtle detail. At least one luminance weight must be positive. The renderer normalizes the weights.
- Original opens by default. Colored uses source colors, with an optional ANSI 256 palette under Characters & color. The cats and stars stay outside the exported artwork. Enable reduced motion in your system settings to freeze the desktop animations.
- FPS limits the redraw rate. At zero, a video opens up to half a second in to avoid black lead-ins. Seek to choose a still. Raise FPS to play or record. Reduce columns if a device struggles.
- Camera recording starts from the current feed. Press **E** again to stop and save. File export runs the full video from the beginning at normal speed. Keep the tab visible. Browser codec support determines WebM or MP4 availability. Long recordings can exhaust memory. Use the download link in Export if an automatic download is blocked.
- PNG and video include only the artwork. TXT contains plain glyphs and ANSI includes terminal color codes. Clipboard access and camera capture need localhost or HTTPS.

## Deploy on GitHub Pages

Publish only the site under `docs/`. In the repository, open **Settings → Pages → Deploy from a branch**, select the project branch and **/docs**, then save. Open the HTTPS URL Pages provides. Relative paths support a repository subdirectory. There is no build step or separate server application.

For phone testing before publishing, use an authenticated HTTPS development tunnel to port 8000. Open the URL directly in Chrome, sign in if required, then tap **Open camera** and allow access. A phone using its own browser can use its own cameras independently of Phone Link.

## Verify

The end-to-end suite uses Playwright with installed Chrome, a temporary loopback server mounted at `/ascii/`, and two simulated cameras. It does not activate physical cameras. Install the test dependency in the project environment and run

```powershell
.\.venv\Scripts\python.exe -m pip install --no-cache-dir playwright==1.66.1
.\.venv\Scripts\python.exe verify.py
```

By default the suite looks for the five sample MP4 filenames in Downloads. To use other short, seekable clips with visible motion, run `verify.py --clips video1.mp4 video2.mp4 --photos image1.jpg image2.jpg` with the same interpreter. Screenshots, the decoded still and sample downloads stay under the ignored `artifacts/` directory.

The self-hosted Fira Code, IBM Plex Mono, JetBrains Mono and Space Mono files come from Fontsource. Their license files are included alongside the fonts. Courier New and Consolas use system fonts where available.

