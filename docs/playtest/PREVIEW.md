# Playing the Whiteout preview

The preview is the Whiteout branch (`pass5-whiteout`) built with `npm run build:preview`.
- **Defaults:** a first visit starts at Classic · Whiteout Ridge · Normal · Sprint (3 km), with the tutorial and sound on.
- **Build badge:** the bottom-right corner shows `preview <commit> · <sources>`. Include it in screenshots or bug reports.
- **Unchanged:** the production website, PR #9 and the save format.

Controls:

| Action | Keyboard | Controller |
|---|---|---|
| Steer | ← → or A D | left stick |
| Tuck ("french fry") | ↑ or W | right trigger |
| Brake ("pizza") | ↓ or S | left trigger |
| Drift | Shift | RB |
| Pop / jump | Space | A |
| Pole push / recover | R | Y |
| Look back | C | B |
| Pause | Esc or P | Start |
| Skip a cinematic you have already seen | Esc or Enter | Start |

The tutorial teaches the rest. Settings → Controls lets you rebind keys.

## 1. Hosted preview (no install)

Open the link the owner was given. It is a private Claude artifact page, visible only to its owner until they share it.
- Click once inside the page before playing, so the browser allows sound.
- The page's sandbox blocks downloads, so the facilitator's playtest-log export (Ctrl+Shift+L) does not work there. Use option 2 or 3 for pilot sessions.

## 2. Downloaded build (static zip)

1. Unzip `skifree-whiteout-preview-<commit>.zip`.
2. Serve the folder over HTTP. Opening `index.html` directly from disk does not work, because browsers block module scripts on `file://`.
   - **Windows, Python installed:** open PowerShell in the unzipped folder and run `py -m http.server 4173`.
   - **Windows or WSL, Node 22 installed:** run `npx --yes serve -l 4173 .` in that folder.
3. Open http://localhost:4173 in Chrome or Edge.

## 3. From the repository (Windows with WSL, or Linux/macOS)

Run these in a WSL (Ubuntu) terminal with Node 22. To get Node 22, run `curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs`, or use nvm.

```bash
git clone https://github.com/SkillfulHacking/skifree-the-last-descent.git
cd skifree-the-last-descent
git checkout pass5-whiteout
npm ci
npm run play          # builds dist-preview/ and serves it at http://localhost:4173
```

Open http://localhost:4173 in Chrome or Edge **on Windows**: WSL forwards localhost.
- **Pilot sessions (consented telemetry):** open http://localhost:4173/?playtest instead. A red "Playtest log on" tag appears, and Ctrl+Shift+L saves the session log (see `PILOT.md`).
- Raw logs stay in the facilitator's private store and never go in the repository.

`npm run build:preview` alone writes the static build to `dist-preview/`. It never writes to `dist/`, which is the GitHub Pages build.

## Verifying a build

`dist-preview/build-info.json` records the commit (`gitHead`), a hash of the game sources (`srcHash`), the build time and `"preview": true`. The badge shows the first 7 and 8 characters of the first two.

The build script refuses an output that has a source map, an env file, a playtest export, or any file type the game doesn't ship.
