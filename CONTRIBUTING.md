# Contributing to WhirlClip

Bug reports, ideas and pull requests are welcome.

## Run and test

```bash
npx serve .
node test/engine.test.js
```

The browser test needs Google Chrome:

```bash
npm install --no-save playwright-core
node test/browser.test.js
```

It opens the page at computer and phone size, goes from an MP4 to a PDF and saves pictures of every state in `test/shots/`.

## Style

- Plain HTML, CSS and JavaScript. No framework, no build step, nothing loaded from other servers.
- Everything stays on the user's device.
- All paper drawing is in millimetres. If you change the sheets, the check ruler must stay 5 cm.
- It must work with a finger on a phone as well as with a mouse and keyboard.
- Only describe what you really tested, and update `README.md` and `CHANGELOG.md` when something changes.

## Privacy reminder

Look at your screenshots and clips before you post them. Remove faces, names and anything private.

By contributing you agree that your contribution is licensed under the [MIT License](LICENSE).
