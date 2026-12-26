# What Holds

A single-player strategy game about a conqueror in an invented country, about two thousand years ago. You begin as the warden of a small town. You give people one sentence and they fill the gaps, and what you conquer stays yours only if somebody there has a reason to stay. It runs in the browser and needs no server. Your reign is kept in your own browser, and on a private page also in the database of that page.

The game is being built. The plan is [PLAN.md](PLAN.md), and the types everything passes through are in [packages/contracts/src/index.ts](packages/contracts/src/index.ts).

## Start

You need Node 22 or newer.

```
npm ci
npm run dev
```

The page shows a plain list: the first night of a campaign, without pictures. `?canned=<name>` opens any file from `packages/contracts/canned/`.

## Commands

| Command | Does |
|---|---|
| `npm run check` | types, content files included |
| `npm test` | tests |
| `npm run e2e` | builds the game and plays in it with a browser |
| `npm run gate -- --team=<team>` | everything a change must pass before a pull request |
| `npm run gate:proof` | breaks every rule of the gate once, in throwaway copies |
| `npm run propose -- --title="[<team>] ..." --text=<file>` | merges main, runs the whole gate, pushes, and opens the pull request with the gate line in it. Later, without options, it brings the open one up to date |
| `npm run land -- <number>` | says what landing a pull request would do. With `--go` it does it |

`npm ci` also tells git to look for private text before every push, because every branch of this repository is public. If a push is refused, read what it says and do not go around it.

Who may change which file stands in [OWNERS.json](OWNERS.json). The rules for everybody are in section 6 of the plan.
