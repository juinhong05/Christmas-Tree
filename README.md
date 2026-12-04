# Christmas Tree

An interactive Christmas greeting built with React, Three.js, and the Canvas API, set in a small snowy woodland clearing.

## Live Demo

[Open the Christmas tree](https://christmas-tree-six.vercel.app/)

## Source

[View the project on GitHub](https://github.com/juinhong05/Christmas-Tree)

The `main` branch is connected to Vercel, so pushes to GitHub automatically update the live experience.

## Highlights

- The page opens with a Christmas greeting and snowfall. Select **Tap here for Christmas surprise** to grow the evergreen from the ground up, then watch ribbon, glass ornaments, warm fairy lights, and a gold star appear.
- Drag left or right to rotate the tree, or drag up for a higher view of the boughs and wrapped gifts. A Canvas version is available when WebGL cannot start.
- Background music that starts automatically when allowed by the browser.
- Music pauses when switching tabs, leaving the page, locking the screen, or switching away from the browser on mobile. Previously started music resumes from its paused position when the page is visible and focused again; if the browser blocks resuming, tap the prompt.
- Twelve presents appear under the finished tree once the star lights up. Santa and his reindeer then make three slow passes overhead.
- Keyboard arrow controls for rotation and viewing angle.

## Run Locally

```bash
npm install
npm run dev
```

Open the local address printed by the development server.

## Production Build

```bash
npm run build:vercel
```

The Vercel-ready static site is generated in `dist/vercel`.

## Audio Regression Tests

```bash
node --test tests/audio-lifecycle.test.mjs
```

These tests cover background pausing, returning to the page, blocked autoplay, cleanup, and pending playback requests.

## Project Structure

- `app/page.tsx` contains the Canvas fallback, snowfall, sleigh animation, interaction, and audio.
- `app/woodland-tree.ts` builds and renders the Three.js tree, decorations, snow, and gifts.
- `app/globals.css` contains the full-screen scene and prompt styling.
- `public/last-christmas.mp3` contains the background music.
- `vite.vercel.config.ts` and `vercel.json` configure the Vercel static deployment.
