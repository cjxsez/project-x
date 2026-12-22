# Project X

[Open the invitation](https://project-x-society.glacialmagnolia16.chatgpt.site/letter/)

Sixteen people spend a week together. The invitation opens with a wax seal, and four engraved stamps tell the story of the week. Turn one over, choose it for your reply, then fold and seal the letter.

The invitation and typography study use React 19, TypeScript and Vite. All artwork and fonts load from the site. Replies stay in the open tab. Sealing a letter plays the animation and keeps the draft available to reopen. **Download a copy** saves a printable HTML file. There is no submission endpoint.

## Run locally

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The root opens the invitation.

| Path | Page |
| --- | --- |
| `/letter/` | Open the envelope |
| `/letter/#invite` | Read the invitation |
| `/letter/#week` | Browse the stamps with the arrow keys and turn them over |
| `/letter/#write` | Write a reply and choose a stamp |
| `/letter/type.html` | Compare four type treatments with keys 1–4 |
| `/society.html` | Earlier candlelit dinner edition |
| `/ink/index.html` | Earlier ink study, with Space to pause and R to reset |

## Build and verify

```sh
npm test
npm run preview
```

The test command runs strict TypeScript checks, builds the site and checks local references in the output. To publish on a static host, run `npm run build` and serve `dist/` with directory indexes enabled. Keep the folder structure intact.

To check the interactions, open the envelope, pick the owl, turn it over and choose **Write with this stamp**. Enter two answers and a signature. Seal the letter, reopen it and check that the answers, signature and stamp remain. With reduced motion enabled, the pages should change without waiting for the folds.

## Working on the invitation

- `src/App.tsx` manages navigation, the invitation and the sealed state.
- `src/Stationery.tsx` contains the envelope, engraved borders and crest. `src/folds.ts` animates the paper, flap and wax.
- `src/Album.tsx` contains the four stories. `src/living.ts` animates the engravings and `src/gold.ts` draws the background.
- `src/Reply.tsx` and `src/download.ts` handle the reply and its offline copy.
- `src/TypeStudy.tsx` controls the optional type comparison. The shared styles in `public/letter/` are also embedded in downloaded letters.
- [Artwork credits](ARTWORK.md), [stamp sources and printing instructions](postage/SOURCES.md) and [font licences](public/letter/media/licences.txt) accompany the artwork. The finished stamps are checked in, so the optional print tools are unnecessary for a normal build.

## Earlier editions

The dinner and ink studies remain standalone HTML, CSS and JavaScript under `public/`. To export the dinner edition as one offline file, run `node tools/standalone.cjs dist/Project-X-Edition.html` after a build. The crown and pen strokes can be rebuilt with `node tools/crown.cjs` and `node tools/letter.cjs`.

For the dinner photo album, put approved photographs in `public/photos/` and edit `public/photos.js`. The album appears when the list has an entry.

```js
const photographs = [
  { src: 'photos/first-night.webp', alt: 'Hands passing bread at dinner', caption: 'First night' },
]
```
