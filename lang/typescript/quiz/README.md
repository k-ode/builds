# Type Daily

A small browser-based TypeScript puzzle editor with syntax highlighting and real compiler checks. Edit an answer, then use **Check answer** or Ctrl/Cmd+Enter. Hints and sample solutions are available on demand.

## Run locally

Open `index.html` in a browser. The app is static and needs no build step, package installation, or API keys. For a local HTTP preview, run `python -m http.server 8000` from this directory and open <http://localhost:8000/>.

## Files

- `studio.js` defines a repeating rotation of 14 authored challenges across Quick, Core, and Stretch difficulty. Each includes starter code, a hint, a sample solution, and compiler checks.
- `puzzles.js` retains the earlier challenges so existing attempts can be finished with their original checks.
- `app.js` implements the editor, compiler integration, and progression.
- `styles.css` and `index.html` provide the interface.
- `vendor/` contains TypeScript 5.9.3, bundled standard library declarations, and third-party license notices.

Answers are checked as types without executing the submitted JavaScript. Drafts and solved status use browser local storage. An unsolved puzzle stays open; after solving it, the next puzzle unlocks at the next midnight in Europe/Stockholm. Existing progression starts at puzzle 6.

Progress is specific to the browser and origin. Moving to a different hosting domain does not transfer saved answers automatically.

## Hosting

Serve this directory as static files. All asset references are relative, so it can be mounted under `/lang/typescript/quiz/` or another path. The parent repository deploys its files under `/builds/`, making the eventual path `/builds/lang/typescript/quiz/`.

The import commit skips CI to defer deployment. A future normal push to `main` or manual deployment workflow can publish these files and add the quiz to the generated project directory.
