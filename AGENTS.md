# AGENTS.md

Guidance for AI coding agents working in this repository.

## What this is

The Faust Editor, published at [fausteditor.grame.fr](https://fausteditor.grame.fr): a static web page where one edits, compiles and runs Faust code entirely in the browser. It has no server of its own. The compiler is the WebAssembly one of [@grame/faustwasm](https://github.com/grame-cncm/faustwasm), which also creates the Web Audio nodes; the interfaces of the DSPs are drawn by [@grame/faust-ui](https://github.com/grame-cncm/faust-ui); the code editor is CodeMirror 5.

## Layout

- `index.html` — the editor page; its only script is `import "./src/faustlive"`.
- `faustlive-wasm.html` — a second page, "FaustLive WASM": compiles a `.dsp` file or URL dropped on it, without the editor.
- `src/faustlive.js` — the editor's entry point: CodeMirror, the toolbar and dialogs (`wireUiEvents()`), drag and drop, the URL options, the documentation lookup (ctrl-d, on `faustlibraries.grame.fr`), and the loading of the compiler at the end of the file. It prints `FaustEditor: version x.y.z` in the console.
- `src/compilefaust.js` — compiles the code with faustwasm and creates the node, mono or polyphonic, ScriptProcessor or AudioWorklet, and its faust-ui interface.
- `src/runfaust.js` — the settings: buffer size, polyphony, rendering mode, sample format, audio input, MIDI, and what is kept in `localStorage`.
- `src/faustlive-wasm.js` — the script of `faustlive-wasm.html`.
- `src/utils/` — `network.js` (`fetch` with a timeout), `local-storage.js`, `web-midi-api.js`, and `export-lib.js` / `export-ui.js`, the client of the FaustWeb export service (`https://faustservice.inria.fr` by default, set in `index.html`), which compiles the DSP for native targets on the server, and `terms-of-use.js`, the terms of use of that service (the dialog `#termswrapper` of `index.html`).
- `src/codemirror/` — the Faust mode, its completion and snippets. `faustsnippets.js` is generated: see the README.
- `css/`, `images/` — styles and the README's screenshots.
- `docs/` — notes on the refactoring of October 2025 (`changes-summary.md`, `docs/steps/`). They describe what was done then, not the current state.
- `dist/` — the output of `npm run build`. Gitignored: never edit it.

## Build, run, check

```bash
npm install
npm run dev       # Vite development server, with reloading
npm run build     # writes dist/
npm run preview   # serves dist/, as it will be deployed
npm run lint      # eslint on src
```

- There are no automated tests. The check after a change is a build, then the built editor in a browser (`npm run preview`): load the page, compile a DSP, and play it with the settings the change touches. A change to node creation is checked in ScriptProcessor and AudioWorklet modes, mono and polyphonic (settings dialog, and the ON/OFF menu of the toolbar for polyphony).
- Check the built editor, not only the development server: `vite build` bundles faustwasm the way the deployed site has it, and some faustwasm failures show only in a bundled build (grame-cncm/faustwasm#53 broke AudioWorklet nodes there).
- `npm run lint` does not pass today: 29 problems, mostly `no-undef` on the globals the code shares through `window` (`faust_compiler`, `get_faust_mono_factory`, `faust_poly_factory`...). Compare the count before and after a change rather than expecting zero, and do not let a change add to it. Read a new `no-undef` before dismissing it: it can be a real error (see Conventions).
- The editor works only over HTTP (Web Audio and the wasm need it), never from `file://`.

## Deployment

Every push to `master` deploys: `.github/workflows/main.yml` runs `npm install` and `npm run build` on Node 22.12.0 and publishes `dist/` to GitHub Pages, under the domain of `CNAME`. A push to `master` is therefore a release of the public site: do not push unless asked.

## Conventions

- Settings come from three places, in this order of precedence: the URL (`?buffer=`, `poly=on`, `nvoices=`, `ftz=`, `rendering=`, `sample=`, and the code itself with `code=<url>` or `inline=<base64>`; examples in a comment of `src/faustlive.js`), then `localStorage` (under the key `FaustEditor`), then the defaults of `src/runfaust.js`. `init()` in `src/faustlive.js` calls `loadPageState()` first, then `configureEditorFromUrlParams()`; a timer then saves the settings in use to `localStorage` every second, so those of a URL are kept for the next visit. A new setting follows the same path.
- The settings are `export var` of `src/runfaust.js`, and an imported binding cannot be assigned: another module changes them only through a function of `runfaust.js` (`setPoly`, `applyUrlSettings`...). An assignment from elsewhere is a `ReferenceError` in a module, which `eslint` reports as `no-undef`; one in `configureEditorFromUrlParams` stopped `init()` on any URL with a setting, until it was fixed.
- The compiler and the node generators are created once, in the `async` block at the end of `src/faustlive.js`, and shared through `window`. Keep the faustwasm calls to its public API (`@grame/faustwasm` and the files of `libfaust-wasm/`).
- The Faust libraries come with the compiler (inside `libfaust-wasm.data`); the editor does not serve them.
- The ES module build of faust-ui does not load its own styles: a page that uses it imports `@grame/faust-ui/dist/esm/index.css` next to it.
- No new runtime dependency without the maintainer's approval.
- Nothing is sent to the export service before the user accepts its terms of use: every upload of code (`getSHAKey`, which posts to `/filepost`, and what follows it) is preceded by `if (!(await confirmTerms())) return;`. Today these are `exportFaustSource` and `openBlockDiagram` in `src/faustlive.js`; fetching `/targets` sends no code and is not gated. The acceptance is stored in `localStorage` (`FaustEditor`, property `terms_of_use`) with the version of the text, `TERMS_OF_USE_VERSION`: change that version when the text changes, so that it is accepted again.

## Version and faustwasm updates

- The version is in `package.json` (and the two root entries of `package-lock.json`) and in the `console.log('FaustEditor: version ...')` of `src/faustlive.js`. Change the first two with `npm version <x.y.z> --no-git-tag-version`, and the third by hand: they must agree.
- Most releases follow a faustwasm release. Install it with `npm install @grame/faustwasm@^<version>`: faustwasm is in 0.x, where `^0.19.2` does not accept a 0.20, so the range in `package.json` has to move. The middle number of the editor follows the kind of faustwasm release: a faustwasm minor (new Faust version, new API) gives an editor minor (faustwasm 0.19.0 gave 1.9.0, 0.23.0 gave 1.10.0), a faustwasm patch an editor patch (0.19.2 gave 1.9.1). Agree on the number with the maintainer.
- The commit of such an update is on its own, with the message `Updated with faustwasm x.y.z. Set version to a.b.c.`, and its body says what was checked in the browser.
- Do not commit, tag or push unless asked.

## Related repositories

- [grame-cncm/faustwasm](https://github.com/grame-cncm/faustwasm): the compiler and the Web Audio nodes. A bug in compilation, nodes, polyphony or MIDI handling is usually fixed there, then picked up here by an update.
- [grame-cncm/faust-ui](https://github.com/grame-cncm/faust-ui): the widgets.
- [grame-cncm/faust](https://github.com/grame-cncm/faust): the compiler itself and the libraries.
