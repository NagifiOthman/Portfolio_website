# Portfolio_website

My personal portfolio website: a mountain lake by day, with a hidden developer section behind a terminal puzzle that turns it to night.

## Setup

Requires Node.js 26 (current LTS; see `.nvmrc`).

```sh
npm install
npx playwright install chromium   # once, for the browser tests
npm run dev                       # http://localhost:4321
```

## Scripts

| Command            | What it does                                    |
| ------------------ | ----------------------------------------------- |
| `npm run dev`      | Development server with live reload             |
| `npm run build`    | Static build into `dist/`                       |
| `npm run preview`  | Serve the built `dist/` locally                 |
| `npm run check`    | Type-check Astro and TypeScript files           |
| `npm test`         | Unit tests (commands, puzzles, unlock state)    |
| `npm run test:e2e` | Build, then run browser and accessibility tests |
| `npm run format`   | Format everything with Prettier                 |

## Your content

| What                                  | Where                                                              |
| ------------------------------------- | ------------------------------------------------------------------ |
| Intro, role, goal, skills, education  | `src/data/profile.ts` (`sample(...)` marks a field still to write) |
| Terminal bio (`whoami`) and fun fact  | `src/data/profile.ts`                                              |
| Email, GitHub, LinkedIn               | `src/data/profile.ts` → `links` (missing links stay hidden)        |
| Résumé PDF                            | `public/resume/Othman_Nagifi_Resume.pdf` (`resumePdf` in profile)  |
| My Story text                         | `src/data/story.md` (keep `written:` current; it dates the page)   |
| Internships, one file per term        | `src/content/internships/*.md` (`story` links a blog post)         |
| Photos, captions and notes            | `src/assets/photos/` and `src/data/scrapbook.ts`                   |
| Blog posts                            | `src/content/blog/*.md` (`draft: true` hides a post)               |
| Bug Graveyard stories (approved only) | `src/content/bugs/*.md`                                            |
| Workshop projects                     | `src/content/projects/*.md`                                        |

Anything still marked as a sample shows a dashed **Sample** label. Remove `sample: true` from a content file once it holds real content.

## How the hidden section works

The terminal is a local simulation with a fixed list of commands (`src/scripts/commands.ts`). It never runs code or renders HTML from input. Solving the puzzle sets a flag in `sessionStorage` and opens `/after-hours/`. This is a game, not access control: everything in `dist/` is public, so only publish sanitized, approved stories.

The unlock lasts for one visit. Moving between pages under `/after-hours/` keeps it open; leaving for any daytime page plays a sunrise and locks it again, so the next visit meets the puzzle (`src/scripts/theme.ts`, `src/scripts/sunrise.ts`). The owl flies in on the way in. A refresh, a typed address or reduced motion shows the final theme at once.

The browser tests check that no page leaks a local path or phone number. To also guard against private names (for example internal tool names), list them one per line in `tests/private-terms.local.txt`; git ignores that file.

## Credits

The landscape is based on [“Mt. Niblock reflected in Lake Herbert”](https://commons.wikimedia.org/wiki/File:Mt._Niblock_reflected_in_Lake_Herbert.jpg) by Holly Occhipinti, licensed [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). The colours, softening and night version in `src/assets/scenery/` are changes made for this site (`scripts/make-scenery.mjs`).
