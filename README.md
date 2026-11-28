# LANDSLIDE

A thirty-week election campaign simulator. You hold 45 of 120 seats. You need 61.

**[Play it](https://landslide-eq9.pages.dev)** — no build step, no dependencies, one HTML file.

---

## What it actually simulates

It is a small political-science model, not a quiz with a theme.

**Six voter blocs** — young renters, foundry workers, suburban middles, enterprise,
rural shires and the public sector — each with its own issue salience and ideal
position on five axes (economy, climate, society, borders, the world). Support is
computed per bloc from the distance between your platform and that bloc's
preferences, weighted by salience.

**Swing, not reset.** The campaign starts from the last election result. Every
effect is a movement from that baseline, so voters keep their partisanship: the
country does not re-align because you gave one good speech.

**120 constituencies, first past the post.** Each seat has an incumbent holder,
a last-election share, a margin and a turnout figure. Your campaign applies a
swing to the seats through the bloc composition of each constituency, so a
national vote lead does not translate evenly into seats. Defending 45 and gaining
16 are different jobs.

**Published polls you cannot trust.** Each week, real pollsters (well, invented
ones) publish fieldwork with a sample size, a house effect and a margin of error.
The poll-of-polls is an average of recent fieldwork. There is a hidden, fixed
polling bias in every campaign. If you want the truth, you have to pay for
private polling.

**Money is a hard constraint.** Staff overheads every week, small-donor income,
fundraising that depends on how much business trusts you, and a statutory
campaign spending limit that the Electoral Commission does enforce — with a fine
and an investigation. You cannot do everything, which is the entire point.

**Party unity.** Your members have instincts. Move the platform away from them and
they stop knocking on doors, then start briefing journalists.

**Newspapers.** Five titles with editorial positions endorse the party closest to
them in week 26. The Daily Comet is not going to endorse you if you have spent
the campaign hugging the Greens.

**Election night.** 120 declarations, safe seats first and marginals last, with
seat changes, turnout and a running tally. Then, if nobody has a majority,
coalition talks with the party holding the balance of power.

## Running it

```bash
python3 build.py                      # inlines src/ into dist/index.html
python3 -m http.server 8099 -d dist   # or any static server
```

Source lives in `src/` (`data.js`, `engine.js`, `ui.js`, `style.css`). `build.py`
inlines everything into a single self-contained `dist/index.html`.

## Testing

`test/sim.js` and `test/exp.js` run the real engine headlessly in Node and print
seat distributions for different strategies and presets — the balance numbers
below come from those.

```bash
node test/sim.js
node test/exp.js
```

## Design notes

- The engine is deterministic given a seed, so a campaign can be replayed.
- Icons are inline SVG, so the interface has no icon font, no emoji dependency
  and no network requests at all. The whole game is one file.
- Nothing is stored: no localStorage, no cookies, no analytics.
- The name, the party and the country are fictional. The trade-offs are not.
