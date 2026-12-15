# Access Inspector

A first-person 3D browser game about accessibility, built for a class on the Americans with Disabilities Act and other legislation. You inspect a place with the **CHEC** checklists, decide what to fix while a running repair bill shows what it costs, and then go through the same place as a visitor who lives with your choices.

## How it works

1. **CHEC 101.** The game opens with a seven-scene, captioned, keyboard-operable animated intro (about 90 seconds, drawn entirely in code) that follows Maya and Rosa, lets players try a 30 vs 32 inch doorway (doorways are judged by their clear opening, with the door open 90 degrees), and respects Reduce motion; narration is optional, off by default, and can be skipped at any time. Then a short lesson on why the Community Health Environment Checklist exists and how to use it. Then a practice room where you measure doorways, roll a wheelchair up two ramps and check the light in a dim hallway.
2. **Pick a place.**
   - **Maple Court Apartments**: based on my accessibility audit of a real building. Spots tagged "From my real audit" come from that audit.
   - **Riverbend Zoo**: the front gate, a steep hill, the sea lion overlook, a dark railroad underpass and a family restroom.
   - **Hillcrest Art Museum**: a street crossing, the grand front steps, a sunny sculpture hall, a dim hallway, a painting gallery and a restroom.
   - **Aurora Penthouse** (a reward place, open for a sneak peek before you earn it): a private elevator lobby, a front door, a great room with a kitchen island and a glass wall, a terrace door, a dim hallway and a spa bathroom.
3. **Phase 1: Inspect.** Walk around and find each yellow **?** marker. For each one, pick the right tool (tape measure, force gauge, light meter, angle finder, stopwatch, or look and listen), then **use it on the thing itself**: click one end of a doorway, then the other, and the tape stretches between them and reads out as you go. Check the reading against the real CHEC item and decide whether it passes. (**Settings → Measure for me** skips the aiming.) Then choose fixes. Each one adds to a running repair bill on screen, so you see what accessibility costs the people who manage the building. You get an audit report with a CHEC score before and after your fixes.
4. **Phase 2: Walk through it.** Play as **Maya**, who uses a manual wheelchair, and then as **Rosa**, who has low vision. You move the way they do. Narrow gaps, ledges, steep slopes and heavy doors stop Maya. Dim light and glare blur Rosa's view. Each barrier you missed or didn't fix costs energy.
   **Rewards.** Your inspection score unlocks rewards: **50%** a pet (a dog or cat that follows you; point at it and click to say hello), **75%** the Pro Inspector kit (a gold badge on your reports, a laser measure, and a safety vest for your pet), **100%** the luxury penthouse for good (you can open it for a look before then).
5. **Wrap-up.** Results, a "Two views" comparison of what you saw and what they lived, what the fixes cost, a "Who's responsible?" activity and discussion questions.

All four places are made up: their names, layouts, measurements and barriers were invented for teaching. The only exception is the apartment spots tagged "From my real audit", which are things I found at a real building. The game says so on the place-selection screen and the sources page.

## Controls

| Action | Keyboard and mouse | Controller |
| --- | --- | --- |
| Look | Mouse (click the view first). No mouse: **Z** and **X** turn, **R** and **F** look up and down. | Right stick |
| Move | **W A S D** or the arrow keys. **Shift** goes faster. **Settings → Walking speed** sets your normal pace. | Left stick |
| Jump (not in a wheelchair) | **Space** | **RT** |
| Inspect, open a door, press a button | Point the crosshair at it and click, or press **E** or **Enter**. | **A** |
| Switch mode (practice and Phase 1) | **1** walk, **2** wheelchair, **3** low vision | **LB** / **RB** |
| Checklist and "Go there" | **C** | **Y** |
| Controls | **H** | **X** |
| Say what's around you | **T** | **D-pad up** |
| Pause menu | **Esc** | **Start** |
| Back / close | **Esc** | **B** |
| Skip the practice room | **P** (or **Skip practice** in the pause menu) | Pause menu |
| Go home and end a visit (Phase 2) | **G**, pressed twice (or the **Go home** button) | Pause menu |

You can change every letter key in **Settings → Keys**, and move each controller action to any button in **Settings → Controller buttons** (if two actions would share a button, they swap). The help text in the game always shows your keys and buttons. **Start** always pauses. In menus, a controller moves focus with the D-pad or left stick, and **left** and **right** change sliders. **Settings → Controller layout** can swap A and B, swap the sticks for left-handed play, or both.

**Touch screens and tablets:** put your thumb on the left side of the screen and drag to move. Drag anywhere else to look around. Tap a door, a button or a **?** marker to use it. The **Menu** button opens the pause menu, and you can tap the mode buttons at the top.

## Settings and saving

Open **Settings** from the title screen or the pause menu. Changes save on this computer right away.

- **Controls:** look speed, invert up and down, controller layout, and your own keys.
- **Display:** graphics quality (Automatic, Low, Medium, High), field of view, text size (Normal, Large, Larger) and a frame-rate counter. On Automatic, the game lowers its resolution when frames slow down and raises it again when there's room. It remembers where it settled, so next time it starts there.
- **Speed test** (title screen Settings only): **Test this computer** tours all three places for about 20 seconds at your graphics setting, then says whether the game runs smoothly here (Smooth, Mostly smooth or Choppy), with frames a second for each place. It offers Low graphics if needed. **Copy result** gives one line with the browser, graphics chip and numbers. Nothing is sent anywhere. **Esc**, **Stop** or controller **B** ends it early.
- **Motion:** head bob, and Reduce motion (no bobbing, no pulsing markers, short fades). If your computer is set to reduce motion, the game starts with this on.
- **Sound:** main, effects and background volume, and captions for sounds, like [Door opens] or [Crossing signal chirps].

The pause menu also has **Stuck? Go back to the start point**, **Restart** and **Quit**. Restart and Quit ask first. Switching to another tab pauses the game.

Your inspection saves as you play. If you quit or close the tab, choose **Continue** on the title screen to pick up where you left off, in the same spot. After the inspection, Continue takes you back to your audit report and the visits. Your best score at each place is saved too, and the place list shows it.

## Sound

All sound is made in code. There are no sound files. You hear footsteps that change with the floor (tile, wood, carpet, grass, gravel), wheelchair wheels (louder on gravel), a cane tapping in low-vision mode, doors, push buttons, door openers, the crosswalk signal, the elevator chime, sea lions, birds and traffic outside, and a hollow echo in the zoo underpass. Sounds come from where things are: left, right, near or far.

## How to play

A printable directions sheet with screenshots is in [`docs/How-To-Play.pdf`](docs/How-To-Play.pdf) (12 pages). The same sheet as a web page is [`docs/how-to-play.html`](docs/how-to-play.html); open it in a browser and choose Print to make your own copy. It covers the controls, every screen from the title to the wrap-up, and what to try when something goes wrong.

## Play it

**On your computer:** download the repo (green **Code** button → **Download ZIP**), unzip it and double-click `index.html`. It runs in an up-to-date Chrome, Edge, Firefox or Safari and works offline.

**From a link:** turn on GitHub Pages (repo **Settings → Pages → Deploy from a branch → main / root**). The game is then at `https://mng2545-maker.github.io/Game-For-Class/`.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page |
| `style.css` | Screens, panels and the heads-up display |
| `js/content.js` | Shared words: the CHEC 101 slides, tools, visitors, wrap-up text and sources |
| `js/loc-practice.js` | The CHEC 101 practice room |
| `js/loc-university.js` | Maple Court Apartments |
| `js/loc-zoo.js` | Riverbend Zoo |
| `js/loc-museum.js` | Hillcrest Art Museum |
| `js/loc-penthouse.js` | Aurora Penthouse |
| `js/intro.js` | The animated, captioned CHEC 101 intro |
| `js/people.js` | The visitors and other people: faces, hair, outfits and props |
| `js/decor.js` | Scenery detail: trees, ponds, a waterfall, marble, mouldings and posters |
| `js/pet.js` | The pet you earn, and how it follows you |
| `js/measure.js` | Using the tape, laser, light meter and other tools on the thing itself |
| `js/app.js` | Game flow: screens, inspection, repair bill, encounters, report, wrap-up, pause menu and settings |
| `js/settings.js` | Settings, key choices and saved progress |
| `js/audio.js` | Sound effects, background sound and captions, all made in code |
| `js/engine.js` | First-person movement, collisions, the wheelchair and low-vision modes, the controller and graphics quality |
| `js/world.js` | Building blocks for the 3D places: rooms, walls, doors, ramps, stairs, signs and people |
| `js/textures.js` | Textures drawn in code (brick, wood, carpet, tactile domes and more) |
| `vendor/three.min.js` | three.js r159, the 3D library (MIT License) |
| `tests/` | Automated tests (see below) |
| `docs/how-to-play.html`, `docs/How-To-Play.pdf`, `docs/img/` | The directions sheet and its screenshots |
| `QUALITY.md` | A quality checklist for the game, with the evidence for each item |

## Change the game

Each place is one file in `js/`. Every inspection spot is one block with its name, the CHEC items, the reading, whether it's a barrier, the fixes and their costs, and what Maya and Rosa do when they reach it. You can reword any text or change a cost without touching the game code. Shared words, such as the slides, wrap-up text and sources, are in `js/content.js`.

## Accessibility

- Every screen and panel is plain HTML with headings, labeled buttons and visible focus, and it works with a keyboard alone.
- The 3D view can be played without a mouse, using the keys above, or with a controller.
- Keys can be changed. Text size, look speed, field of view, head bob, motion and every volume can be changed.
- Sounds have captions.
- Short messages are announced to screen readers.
- Press **T** (or D-pad up) to hear what's around you: where your goal or the nearest spot left is, whether something is right in front of you, and the doors, buttons and spots you can see, each with how far and which way. Things behind walls are left out. The text shows on screen and is read out by screen readers.
- Pass or barrier is never shown by color alone. There are always words and an icon.
- Every screen and panel was checked with the axe accessibility checker (WCAG 2.1 A and AA rules plus best practices), with no violations.

## Tests

The `tests` folder drives the real game in a headless browser and checks it from end to end:

| Test | What it checks |
| --- | --- |
| `smoke` | Every place, both phases, both visitors, with and without fixes, and every wrap-up screen, with no errors. Load time, no memory growth after loading places again and again, steady shadows, and no objects appearing or vanishing after a place loads. |
| `physics` | 55 checks: each barrier stops the wheelchair, each fix lets it through, walking can do what it should, falling out of the world puts you back on solid ground, and movement stays fast to compute. |
| `systems` | Settings and saving, the speed test, Continue, key changes, the pause menu, captions, sounds, the repair bill, no guide arrows outside practice, HUD layout at three sizes, the hover outline, the controller and its layouts, touch controls, a graphics-card reset, switching tabs, blocked storage, and the screen shown when 3D graphics can't start. |
| `a11y` | The axe accessibility checker (WCAG 2.1 A and AA plus best practices) on every screen and panel. |
| `intro` | The animated intro: all seven scenes, captions and the text description, play, pause, back, next, slower pace, skip with a button and with Esc, the barrier taps, the doorway slider and the fix toggle, keyboard use, Reduce motion, and returning players. |
| `elevator` | The apartment elevator: the call button lights, the doors open and close, the car's floor buttons, the floor display counting up, the chime, the closed-off 2nd floor, a wheelchair rolling into the car with the buttons in reach, and the doors staying open longer with the fix. |
| `practice` | The practice room played with the keyboard alone, including measuring a doorway with the tape and skipping practice with P. |
| `play` | Rewards at 50%, 75% and 100%, adopting and keeping a pet, the pet following and sitting, and measuring with each tool (aimed, "Measure for me", the laser, cancel). |
| `perf` | Performance budgets at every place and quality level: CPU time per frame, no frame long enough to stutter, no shaders compiled mid-play, garbage collection, draw calls, triangles and graphics memory. Prints a table of the numbers. |
| `browsers` | Plays the game in Firefox and in WebKit (the engine Safari uses): every place draws, keys, pointing at things, the pause menu, settings, a visit, the report, the speed test, sound, and no script errors. A browser that isn't installed is skipped. |
| `visitors` | An autopilot plays Maya and Rosa through every place, with no fixes and with fixes. Every visit must play to its end, and with fixes, each visitor must reach her goal on her own. |

To run them, you need [Node.js](https://nodejs.org). Then:

```bash
cd tests
npm install
npx playwright install chromium
npm test
```

`npm run test:quick` skips the visitor autopilot, the performance budgets and the other browsers. Results of the latest run are in `QUALITY.md`.

The `browsers` test needs Firefox and `geckodriver`, and WebKitGTK's `WebKitWebDriver` and `MiniBrowser` (on Ubuntu: `sudo apt install webkit2gtk-driver`). If they aren't on your PATH, set `FIREFOX_BIN`, `GECKODRIVER`, `WEBKIT_DRIVER` or `MINIBROWSER` to their paths. It opens real browser windows; on a computer with no screen it starts a virtual one with Xvfb.

## Before presenting

- [ ] Check it on the computers you'll present with. Open the game, go to **Settings → Test this computer**, and copy the result. Do this on a school laptop, in Safari on a Mac or iPad, and in Edge on Windows. If one says Choppy, try **Use Low graphics** and test again. The test computer that built this has no graphics chip, so these real-computer checks haven't been done yet.
- [ ] Click each link on the Sources screen once to make sure it still opens. The links (`AI.SOURCES` in `js/content.js`) were found with a web search on December 13, 2026, because the government sites couldn't be opened from the computer this was built on. If you open them on a later day, change the "Links checked" date to that day.
- [ ] The apartment elevator Braille and chime spot is based on an audit item marked "[Verify]". Confirm it, or change that spot.
- [ ] Check that every apartment spot tagged "From my real audit" matches the audit.

Fix costs are simplified game estimates, not real quotes.
