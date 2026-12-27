# Pest Patrol — Beta 0.02

Play: https://neo4uo.github.io/pest-patrol/

- Drag to move and automatically spray pests. On a touchscreen, lifting your finger pauses the game; press Resume to continue. The pause button, P, Space or Escape also pause; leaving the game tab/window pauses without advancing the wave clock.
- A spreader power-up falls once at a randomly chosen time in waves 1–5. Catch it with your sprayer to fire three shots in a cone until the game ends.
- Enter an optional nickname after a game to submit your score to the shared top-three leaderboard. Each nickname has one best displayed score. Nicknames and scores are public; no login or real names are required. Scores are client-reported, with basic validation and one submission per run, not cheat-proof.
- No advertising.

## Source

The game is the standalone `index.html`, served by GitHub Pages. The live leaderboard API is hosted separately at https://pest-patrol-leaderboard.sinceremochi64.chatgpt.site with Cloudflare D1. The `leaderboard/` folder mirrors the deployed Worker source and SQL migration. To deploy elsewhere, provision a D1 database, apply the migration, bind it as `DB`, deploy the Worker and set `API` in `index.html` to its URL. The Worker restricts browser score writes to the game's GitHub Pages origin; update `GAME_ORIGIN` if the game moves.

## Tests

```sh
node tests/game-test.cjs
cd leaderboard
node test.mjs
```

Run the API tests with Node 22.13+ (built-in SQLite). The game logic tests use a mock DOM and API, not a full browser.
