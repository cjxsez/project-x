# Project X

[Open the invitation](https://project-x-society.pages.dev/letter/)

Sixteen people spend a week together. The invitation opens with a wax seal, and four engraved stamps tell the story of the week. Turn one over, choose it for your reply, then fold and seal the letter.

The invitation and typography study use React 19, TypeScript and Vite. All artwork and fonts load from the site. **Seal and send** saves the letter to Cloudflare D1. Writers can reopen the sent copy in the same tab or download a printable HTML file. Drafts remain in memory. The typography study never sends letters.

## Run locally

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev:pages
```

Open the URL printed by Wrangler. This builds the site and starts Pages Functions with an isolated local D1 database. Run the command again after frontend changes. For styling with hot reload, use `npm run dev`. Vite alone serves the frontend without the submission API.

| Path | Page |
| --- | --- |
| `/letter/` | Open the envelope |
| `/letter/#invite` | Read the invitation |
| `/letter/#week` | Browse the stamps with the arrow keys and turn them over |
| `/letter/#write` | Write a reply and choose a stamp |
| `/letter/#admin` | Reviewer sign-in and private mailbox |
| `/letter/type.html` | Compare four type treatments with keys 1–4 |
| `/society.html` | Earlier candlelit dinner edition |
| `/ink/index.html` | Earlier ink study, with Space to pause and R to reset |

## Build and verify

```sh
npm test
```

The tests check the TypeScript build, asset references, submission retries, validation, reviewer permissions, session expiry, search and concurrent reviews. API tests use in-memory SQLite, a simulated GitHub sign-in and a fake Cloudflare mail response. They also check that a single decision sends only once, failed deliveries can be retried, and a revoked link no longer opens.

To check the interactions, open the envelope, pick the owl, turn it over and choose **Write with this stamp**. Use the local D1 build to enter two answers, a signature and an email address. Seal the letter, reopen it and check that the answers, signature and stamp remain. With reduced motion enabled, the pages should change without waiting for the folds.

## Production and reviewer access

Cloudflare Pages builds the main branch with `npm run build` and serves `dist/`. It also compiles the root `functions/` directory. Keep the production D1 binding named `DB` and the encrypted variable `GITHUB_CLIENT_SECRET` in the Pages project settings. Keep both out of preview deployments. The first API request initializes the schema if needed.

The ampersand at the bottom right opens [the mailbox](https://project-x-society.pages.dev/letter/#admin). GitHub sign-in requests public identity only. The API matches immutable GitHub user IDs against the two approved reviewers in `server/auth.ts`. Sessions expire after eight hours and end on sign-out. No GitHub tokens are stored in D1. If the production host changes, update the allowed origin and the GitHub application's exact callback URL together.

Each reviewer sees the shared decision, the outgoing message and their own private notes. Anyone with direct production database or deployment access may have access to the underlying data. Restrict those permissions accordingly.

### Acceptance letters

Choose **Accepted** on a letter, add a personal paragraph if you like, then use **Preview letter** to open the addressed envelope in a new tab. Click **Accept & send letter** to save the decision and email the writer at the address on their original submission. Other statuses and private note edits send nothing.

The email contains a private link. Anyone with the link can open it without signing in. The link stays valid until you change the decision. That change invalidates the old link, even if you later accept the writer again. The page retrieves just the signature, stamp number and outgoing paragraph. Neither the original answers nor reviewer notes go to the email provider or the recipient page.

In production, set `CF_EMAIL_ACCOUNT_ID` and an encrypted `CF_EMAIL_TOKEN` with Cloudflare Email Sending edit access on the account that verified `risingfounder.net`. Redeploy after changing either setting. The sender is fixed to `Project X <letters@risingfounder.net>`. Local development and preview deployments cannot send mail.

The mailbox marks mail sent when Cloudflare reports it delivered or queued. This does not guarantee inbox placement. If sending fails, the decision stays saved. Refresh the review and check Cloudflare's sending log before using **Retry email** if the first attempt timed out. Retrying reuses the link and message. It may deliver another copy if the provider received the first request but failed to acknowledge it.

- `server/acceptances.ts` stores delivery state and resolves private links. `server/email.ts` builds the email.
- `src/Acceptance.tsx` renders the same stationery and animation for previews and recipients.
- `functions/api/[[path]].ts` handles requests and the production origin check.
- `server/letters.ts` contains the schema, submission limits, search and review updates.
- `src/ReviewDesk.tsx` and `src/Mailbox.tsx` contain the sign-in screen, mailbox and letter reader.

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
