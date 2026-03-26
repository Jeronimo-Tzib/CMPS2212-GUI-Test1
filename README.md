# CMPS2212-Test1-GUI

================================================================
  CINE-SEARCH PRO
  CMPS2212 — GUI Programming | Test #1
  Jeronimo Tzib
================================================================

OVERVIEW
--------
Cine-Search Pro is a movie search dashboard built with plain
HTML, CSS, and Vanilla JavaScript. It connects to the TMDB
(The Movie Database) API to let users search for films and
view details including cast and trailers.

No frameworks. No libraries. Everything written from scratch.


FEATURES
--------
  - Live search with 300ms debounce
  - AbortController cancels stale in-flight requests
  - Results cached in a Map — repeated searches hit zero network
  - DocumentFragment + <template> for performant DOM rendering
  - Three concurrent detail fetches via Promise.allSettled
  - Graceful degradation if any one fetch fails
  - Keyboard navigation (ArrowUp / ArrowDown / Enter / Escape)
  - XSS-safe title highlighting using the DOM API


FILES
-----
  index.html   — page structure and template
  style.css    — all styling, no external fonts or libraries
  app.js       — all application logic
  config.js    — TMDB API credentials (not committed to repo)


SETUP
-----
  1. Get a free API key at https://www.themoviedb.org
  2. Add your API_KEY and ACCESS_TOKEN to config.js
  4. Open: http://localhost:8000