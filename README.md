# Access Inspector

A first-person 3D browser game about accessibility, built for a class on the Americans with Disabilities Act and other legislation. You inspect a real place with the **CHEC** checklists, decide what to fix on a budget, and then go through the same place as a visitor who lives with your choices.

## How it works

1. **CHEC 101.** A short lesson on why the Community Health Environment Checklist exists and how to use it. Then a practice room where you measure doorways, roll a wheelchair up two ramps and check the light in a dim hallway.
2. **Pick a place.**
   - **University Square Apartments**: based on my accessibility audit. Spots tagged "From my real audit" come from that audit.
   - **Saint Louis Zoo**: the front gate, a steep hill, the sea lion overlook, a dark railroad underpass and a family restroom.
   - **Saint Louis Art Museum**: a street crossing, the grand front steps, a sunny sculpture hall, a dim hallway, a painting gallery and a restroom.
3. **Phase 1: Inspect.** Walk around and find each yellow **?** marker. For each one, pick the right tool (tape measure, force gauge, light meter, angle finder, stopwatch, or look and listen), check the reading against the real CHEC item and decide whether it passes. Then spend your $5,000 budget on fixes. You get an audit report with a CHEC score before and after your fixes.
4. **Phase 2: Walk through it.** Play as **Maya**, who uses a manual wheelchair, and then as **Rosa**, who has low vision. You move the way they do. Narrow gaps, ledges, steep slopes and heavy doors stop Maya. Dim light and glare blur Rosa's view. Each barrier you missed or didn't fix costs energy.
5. **Wrap-up.** Results, a "Two views" comparison of what you saw and what they lived, what the fixes cost, a "Who's responsible?" activity and discussion questions.

The zoo and museum use real names, but their layouts, measurements and barriers are made up for teaching. The game says so on the place-selection screen and the sources page.

## Controls

| Action | Keys |
| --- | --- |
| Look | Mouse (click the view first). No mouse: **Q** and **E** turn, **R** and **F** look up and down. |
| Move | **W A S D** or the arrow keys. **Shift** goes faster. |
| Inspect, open a door, press a button | Point the crosshair at it and click, or press **Space** or **Enter**. |
| Switch mode (practice and Phase 1) | **1** walk, **2** wheelchair, **3** low vision |
| Checklist and "Go there" | **C** |
| Help | **H** |
| Free the mouse | **Esc** |

## Play it

**On your computer:** download the repo (green **Code** button → **Download ZIP**), unzip it and double-click `index.html`. It runs in an up-to-date Chrome, Edge, Firefox or Safari and works offline.

**From a link:** turn on GitHub Pages (repo **Settings → Pages → Deploy from a branch → main / root**). The game is then at `https://mng2545-maker.github.io/Game-For-Class/`.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page |
| `style.css` | Screens, panels and the heads-up display |
| `js/content.js` | Shared words: the CHEC 101 slides, tools, visitors, wrap-up text, AI credit and sources |
| `js/loc-practice.js` | The CHEC 101 practice room |
| `js/loc-university.js` | University Square Apartments |
| `js/loc-zoo.js` | Saint Louis Zoo |
| `js/loc-museum.js` | Saint Louis Art Museum |
| `js/app.js` | Game flow: screens, inspection, budget, encounters, report and wrap-up |
| `js/engine.js` | First-person movement, collisions, and the wheelchair and low-vision modes |
| `js/world.js` | Building blocks for the 3D places: rooms, walls, doors, ramps, stairs, signs and people |
| `js/textures.js` | Textures drawn in code (brick, wood, carpet, tactile domes and more) |
| `vendor/three.min.js` | three.js r159, the 3D library (MIT License) |

## Change the game

Each place is one file in `js/`. Every inspection spot is one block with its name, the CHEC items, the reading, whether it's a barrier, the fixes and their costs, and what Maya and Rosa do when they reach it. You can reword any text or change a cost without touching the game code. Shared words, such as the slides, wrap-up text, AI credit and sources, are in `js/content.js`.

## Accessibility

- Every screen and panel is plain HTML with headings, labeled buttons and visible focus, and it works with a keyboard alone.
- The 3D view can be played without a mouse, using the keys above.
- Short messages are announced to screen readers.
- Pass or barrier is never shown by color alone. There are always words and an icon.
- Every screen and panel was checked with the axe accessibility checker (WCAG 2.1 A and AA rules plus best practices), with no violations.

## Before presenting

- [ ] Add exact URLs and access dates for the online sources (`AI.SOURCES` in `js/content.js`): the 2010 ADA Standards, the HUD Fair Housing Act page, the ADA Title II and Title III regulations, and the Access Board's accessible pedestrian signals page.
- [ ] Make sure the AI credit line matches the course AI policy (`aiCredit` in `js/content.js`).
- [ ] The University Square elevator Braille and chime spot is based on an audit item marked "[Verify]". Confirm it, or change that spot.
- [ ] Check that every University Square spot tagged "From my real audit" matches the audit.

Fix costs are simplified game estimates to balance the budget, not real quotes.
