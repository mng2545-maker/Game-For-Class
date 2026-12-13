# Access Inspector

A short two-phase browser game about accessibility, built for a class on the Americans with Disabilities Act and other legislation. It's based on my accessibility audit of University Square Apartments.

- **Phase 1: Inspect.** You're an accessibility inspector with a $5,000 budget. Walk through five rooms, inspect three spots in each, flag the barriers and decide what to fix.
- **Phase 2: Walk through it.** You become Maya, who uses a manual wheelchair, or Rosa, who has low vision. You start with 10 energy. Every barrier you missed or didn't fix is now in your way.
- **Wrap-up.** Results, a side-by-side "Two views" comparison, insights, a "Who's responsible?" matching activity and discussion questions.

One play-through takes about 5 to 10 minutes. You can replay Phase 2 as the other visitor.

## Play it

**On your computer:** download the repo (green **Code** button → **Download ZIP**), unzip it and double-click `index.html`. It opens in any modern browser and works offline.

**From a link:** turn on GitHub Pages (repo **Settings → Pages → Deploy from a branch → main / root**). The game is then at `https://mng2545-maker.github.io/Game-For-Class/`.

## Change the game

All text, costs and answers are in **`data.js`**. You don't need to touch the game code to:

- reword any screen, barrier, fix or encounter
- change a cost or an energy cost
- change which barriers each visitor runs into (`route` under each visitor)
- edit the AI credit line, discussion questions or sources

**Use real photos from the audit:** put the photo in an `images/` folder and add `photo: "images/your-photo.jpg"` to that room in `data.js`. Then adjust each spot's `marker: { x, y }` (percent across and down the picture) so the numbered circles sit on the right spots. Rooms without a photo use the built-in drawings, which also show the Phase 1 fixes during Phase 2.

## Accessibility

The game is meant to pass its own inspection:

- Every room picture has alt text, and every clickable spot also has a labeled button.
- It works with a keyboard alone (Tab, Enter, Space), and focus moves to each new screen's heading.
- Budget and energy changes are announced to screen readers.
- Large text (20px base), high-contrast colors and big click targets.
- Barrier vs. OK is never shown by color alone: there are always words and an icon (⚠ ✔ ✖).
- Plain-language button labels, like "Move the table ($0)".

I checked every screen with the axe accessibility checker, and it found no violations.

## Before presenting

- [ ] Add exact URLs and access dates for the 2010 ADA Standards and the HUD Fair Housing Act page (`sources` in `data.js`).
- [ ] Make sure the AI credit line matches the course AI policy (`aiCredit` in `data.js`).
- [ ] The elevator Braille and chime spot is based on an audit item marked "[Verify]". Confirm it, or change that spot.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page |
| `style.css` | Look and layout |
| `data.js` | All game content: rooms, spots, fixes, visitors, wrap-up text, sources |
| `art.js` | The room drawings |
| `game.js` | Game rules and screens |

Fix costs are simplified game estimates to balance the budget, not real quotes.
