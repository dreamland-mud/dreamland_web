# DreamLand help MCP server

Public, read-only [MCP](https://modelcontextprotocol.io) server over the DreamLand help corpus (the same articles as https://dreamland.rocks/help.html, in English, Russian and Ukrainian), the item searcher, the news archive and who is online. It serves only what the site and the Discord bot already show.

Endpoint: `https://dreamland.rocks/mcp/help` (Streamable HTTP, no auth).

```bash
claude mcp add --transport http dreamland-help https://dreamland.rocks/mcp/help
```

Claude Desktop / claude.ai: Settings -> Connectors -> Add custom connector, URL as above.

## Tools

- `help_search(query, lang, limit)`: ids, titles, kinds and an excerpt. Same ranking as the site and the game client (`static/site/js/helpsearch.js`). A leading facet word narrows it: `spell fire`, `race elf`. A phrase that matches nothing as a whole falls back to its words.
- `help_get(id | keyword, lang)`: the article as Markdown with links to the site, plus See also. A keyword several articles share returns the list to pick from.
- `help_categories(lang)`, `help_list(category, kind, lang)`: browse.
- `item_search(type, query, level_min, level_max, slot, weapon_class, magic_type, stats, align, include_limited, sort, lang, limit)`: armor, weapons, magic items or pets with stats, who may use them, zone and the mob or room they come from. Same data and filters as https://dreamland.rocks/searcher.html (shared `static/site/js/itemsearch.js`); no vnums, limited items marked. A weapon also shows its type (rapier, halberd) and what it strikes with: its own hit first, then the hits that weapon skill opens, each with the skill percent.

- `who(name, lang)`: who is in the game (race, clan, title, remorts), who is on the Discord bridge, this week's peak and unique players. With a name: race, clan, clan rank, remorts. The engine's public `/who` servlet, the one the Discord bot calls; the list is cached for 30 seconds.
- `news_list(query, limit)`, `news_get(id)`: the news archive, newest first, posts as written (mostly Ukrainian). A query keeps posts with every word in the subject or text.

`lang` is `en`, `ru` or `ua` (`uk` works too). Untranslated text falls back to Russian, like the game.

## Data and freshness

Reads `static/data/help-index.json` and `help-body-{ru,en,ua}.json`, which `site.js/build-help.js` writes from the game's dump, and re-reads them when the index changes. The dump is rendered for a level-1 character, so nothing immortal-only or level-gated is served. A help edit reaches the server as: content deploy -> `plug reload web` (or the hourly dump) -> site data build (drone, or the 30-minute timer).

News come from `static/data/news-all.json`, which `site.js/build-news.js` writes from the game's note dump (`webdump news`).

`who` asks `MUD_API` (default `http://127.0.0.1:1235`, the engine's servlet port on the same box).

Items come from `static/data/db_{armor,weapon,magic,pets}.json`: `searcher.cpp` dumps them to `/tmp` at boot and every 4 hours, drone copies them here. Only items placed by zone resets, outside clan and hidden zones, are in them; noident items show no stats. Each file is re-read when it changes.

## Usage counters

`stats.js` counts, per UTC day, each tool call and each connecting client program (`clientInfo.name` from `initialize`). No IPs, no arguments. File: `MCP_STATS`, default `~/mcp-help-stats.json` (live: `/home/dreamland/mcp-help-stats.json`), flushed every minute and on exit, 120 days kept.

## Running

```bash
npm install
PORT=8003 HELP_DATA=../static/data node server.js
HELP_DATA=/path/to/data npm test              # starts the server and calls every tool
node test.js --fresh                          # same, on live data fetched from dreamland.rocks/data
                                              # (who asks MUD_API, default https://dreamland.rocks/api in tests)
node test.js https://dreamland.rocks/mcp/help  # same checks against a running server
```

Live: `dreamland-help-mcp.service` (copy in this directory) on 127.0.0.1:8003, nginx `location /mcp/help` with a 5 r/s per-IP limit (`nginx.conf` here). Drone runs `npm install` on every deploy; the server exits when its own files change and systemd restarts it on the new code.
