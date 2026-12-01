# Raycast Extensions

This repo has one Raycast extension per top-level folder (e.g. `migadu/`). Each folder is a standalone extension with its own `package.json`, `package-lock.json`, and `node_modules`.

- The Raycast username is `elladunbar`. Use it as `"author"` in every extension's `package.json`.
- A shared `.gitignore` lives at the repo root. Don't add per-extension ones.
- To verify a change, run `npx ray build -e dist -o dist` and `npm run lint` inside the extension folder. Don't use plain `npm run build`/`ray build`: it installs the extension into Raycast and can leave duplicate entries (for example after `name` or `author` changes).
