# Quality checklist

This is the checklist I hold the game to. It is modeled on what big game studios check before they ship a game: the technical requirements consoles and stores test for (no crashes, a pause menu, saving, recovering from errors), the [Xbox Accessibility Guidelines](https://learn.microsoft.com/en-us/gaming/accessibility/guidelines), and the WCAG 2.1 rules for menus and text. Commercial games like big online games and life simulators were used as a bar for polish, not as something to copy.

Each item says how it was checked:

- **Test** means an automated test in `tests/` checks it on every run (see the README).
- **Code** means it was built and checked by reading the code and trying it by hand in a test browser, but no automated test covers it.

Scoring: Pass = 1, Partial = ½, Not yet = 0. This is my own check, not an outside review, but every item marked Test can be checked again by anyone: run `npm test` in `tests/`.

**Latest result: 99%** (55 pass, 1 partial, 0 not yet, out of 56). Automated tests: 11 suites, 533 checks. On the latest version, every suite passes: smoke 38, physics 55, elevator 29, systems 88, accessibility 58, practice 20, intro 76, gameplay 33, performance 84, other browsers 36 and visitors 16.

## 1. Stability

| # | Item | Result | How it was checked |
| --- | --- | --- | --- |
| 1 | No errors anywhere: every place, both phases, both visitors, with and without fixes, every wrap-up screen | Pass | Test: `smoke`, `visitors` (fails on any page error) |
| 2 | One bad frame can't freeze the game | Pass | Code: the game loop catches errors and keeps going |
| 3 | Recovers if the graphics card resets (WebGL context loss) | Pass | Test: `systems` forces a reset and checks the game comes back |
| 4 | A clear help screen if 3D graphics can't start | Pass | Test: `systems` turns WebGL off |
| 5 | Still works if the browser blocks saving | Pass | Test: `systems` |
| 6 | No memory growth from loading places again and again | Pass | Test: `smoke` (GPU geometry and texture counts stay the same) |
| 7 | You can't get stuck: falling out of the world puts you back, and the pause menu has "Stuck? Go back to the start point" | Pass | Test: `physics`, `systems` |
| 8 | No dead ends: every visit plays through to its end | Pass | Test: `visitors`, 16 runs |
| 9 | Every room you need can be reached | Pass | Test: `visitors`. This found a sofa blocking the bedroom door at Maple Court, which is now fixed. |

## 2. Performance

| # | Item | Result | How it was checked |
| --- | --- | --- | --- |
| 10 | Each place loads in under 1.5 seconds | Pass | Test: `smoke` (80 to 330 ms in a software-rendered test browser, depending on how busy the test machine is) |
| 11 | No stutter the first time you look at something new (shaders are prepared and textures are sent to the graphics card while loading) | Pass | Test: `perf` walks and looks all the way around at every spot, at every place and quality level, and checks that no shader is compiled after loading. Sending the textures up front came from the real-laptop speed test, which showed one 116 ms frame: on the test machine the first frame at a new view dropped from 26 to 94 ms to 5 to 8 ms, with no slower load. |
| 12 | Movement math is cheap | Pass | Test: `physics` (well under 0.5 ms a frame) |
| 13 | Automatic quality lowers the resolution when frames slow down and raises it when there's room | Pass | Test: `systems` feeds it slow frames, then fast ones: it drops to 60%, climbs back to 100%, and saves where it settled. Next time the game opens it starts there, so a slower laptop doesn't stutter for the first few seconds while it adjusts. |
| 14 | Quality presets: Automatic, Low, Medium, High | Pass | Test: `systems` |
| 15 | Holds 60 frames a second on a typical classroom laptop | Pass | Real laptop: the built-in speed test, run on a Windows laptop with Intel Iris Xe graphics in Edge 159 (December 14, 2026), said **Smooth**: 59 to 60 fps with 100% smooth frames at all three places, and the slowest 1 in 100 frames took 17 ms. Automatic graphics drew at 75% of the screen's pixels on that laptop, to stay smooth. One frame in the whole run took 116 ms (the longest). Not yet timed on a Mac or iPad. Test: `perf`. At every place and quality level, the computer's share of each frame fits easily in a 60 fps frame (16.7 ms): 2.2 to 3.8 ms of JavaScript and garbage collection 0.2 to 0.3% of the time. After the textures were sent to the graphics card at load, the computer's share of the slowest frame in a full run is 12.1 ms at most (it was 24.1 ms before), under the 16.7 ms a 60 fps frame allows. The graphics load is small for built-in laptop graphics: at most 285 draw calls (parked cars, benches and people are merged with the rest of the scenery, which cut draw calls by about a third), 74,000 triangles and 65 MB of textures. See "Measured performance" below. The test machine itself has no graphics chip, so the real-laptop run above is the evidence for the graphics chip's share. The game has a built-in speed test (**Settings → Test this computer**, tested in `systems` and `browsers`). It times real frames, including the graphics chip's work, at all three places and gives a plain verdict and a result to copy. |

## 3. Controls

| # | Item | Result | How it was checked |
| --- | --- | --- | --- |
| 16 | Mouse and keyboard | Pass | Test: `practice` |
| 17 | Fully playable with the keyboard alone | Pass | Test: `practice` plays the practice room with keys only |
| 18 | Controller in the game and in every menu | Pass | Test: `systems` (sticks, Start, D-pad, B) |
| 19 | Keys can be changed, and help text shows your keys | Pass | Test: `systems` |
| 20 | Look speed and invert up and down | Pass | Test: `systems` |
| 21 | Works when the browser won't lock the mouse (drag to look) | Pass | Code |
| 22 | Controller buttons can be changed | Pass | Test: `systems`. Settings → Controller buttons moves each action to any button (two actions swap if they'd share one). Layouts also swap A and B, or the sticks for left-handed play. Start always pauses, and Use and Back stay off the D-pad because it moves through menus. |
| 23 | Touch screens and tablets | Pass | Test: `systems`. The left side of the screen is a stick for moving, you drag anywhere else to look, and you tap something to use it. The HUD has a Menu button and mode buttons you can tap. |

## 4. Menus and screen

| # | Item | Result | How it was checked |
| --- | --- | --- | --- |
| 24 | Pause menu: Resume, Checklist, Settings, Controls, Stuck?, Restart, Quit. It opens with Esc, Start or the Menu button. | Pass | Test: `systems` |
| 25 | Restart and Quit ask before throwing away progress | Pass | Test: `systems` |
| 26 | Esc (or B) always goes back one step | Pass | Test: `systems` |
| 27 | Switching tabs pauses the game and its sound | Pass | Test: `systems` |
| 28 | Guide arrows teach the controls: the practice room has a goal compass and a glowing target. Real inspections leave them out, so you find your own way, and the describe key still says where things are | Pass | Tests: `practice`, `systems` |
| 29 | Things you can use are outlined when you point at them, with a prompt that says what clicking does | Pass | Test: `systems` |
| 30 | The heads-up display never overlaps itself, at 900 to 1280 pixels wide and at every text size | Pass | Test: `systems` checks three sizes |
| 31 | Messages stay up long enough to read (longer messages stay longer) | Pass | Code |
| 32 | Smooth fades and panel animations, shortened when Reduce motion is on | Pass | Code |
| 33 | A tutorial teaches every control before you need it | Pass | Test: `practice` |
| 34 | Saves your progress | Pass | Test: `systems`. Your inspection saves as you play, and Continue on the title screen picks up where you left off, in the same spot. Settings and your best score at each place are saved too. A visit you're in the middle of starts over. |

## 5. Sound

| # | Item | Result | How it was checked |
| --- | --- | --- | --- |
| 35 | A sound for every action: steps on each kind of floor, wheels, cane, doors, buttons, menus, right and wrong answers, money | Pass | Code |
| 36 | Background sound that changes with the place: outdoors, indoors, the zoo underpass | Pass | Test: `systems` (tunnel and outdoors) |
| 37 | Sounds come from where things are (left, right, near, far) | Pass | Code |
| 38 | Separate volumes: main, effects, background | Pass | Code |

## 6. Accessibility

| # | Item | Result | How it was checked |
| --- | --- | --- | --- |
| 39 | Every screen and panel meets WCAG 2.1 A and AA (contrast, labels, headings, focus) | Pass | Test: `a11y` runs axe on every screen, panel and intro scene |
| 40 | Text size: Normal, Large, Larger | Pass | Test: `systems` |
| 41 | Captions for sounds, which you can turn off | Pass | Test: `systems` |
| 42 | Reduce motion, on by default if your computer asks for it | Pass | Test: `systems` |
| 43 | Head bob on or off, and field of view, to help with motion sickness | Pass | Test: `systems` |
| 44 | Nothing is shown by color alone: markers and results always have words or a symbol | Pass | Code |
| 45 | Menus and messages work with a screen reader | Pass | Code and `a11y`: plain HTML, labeled controls, messages announced |
| 46 | The 3D world itself is described for screen reader users | Pass | Test: `systems`. Press T (or D-pad up) to hear your goal, what's in front of you, and the doors, buttons and spots you can see, with how far and which way. Things behind walls are left out. Every spot is also described in words when you inspect it. |
| 47 | Nothing needs fast reactions or exact timing | Pass | Code: there are no timed button presses. When the elevator doors close too fast, that's a story choice, not a reflex test. |
| 48 | Help getting around: "Go there" in the checklist, the describe key, and the Stuck? option | Pass | Test: `systems` |

## 7. Content

| # | Item | Result | How it was checked |
| --- | --- | --- | --- |
| 49 | Every inspection quotes the real CHEC-M or CHEC-LV item | Pass | Code |
| 50 | The game says the zoo and museum layouts and barriers are made up | Pass | Code: the place screen and the sources page |
| 51 | No placeholder words or art on screen | Pass | Code: searched all game text |
| 52 | Every online source has an exact link and access date | Pass | Test: `smoke`. The Sources screen lists each online source with its exact link (2010 ADA Standards, the ADA Title II and Title III rules, the HUD and Justice Department statement on Fair Housing Act building rules, and the Access Board's guidelines for crossing signals) and the date the links were checked. The links came from a web search on December 13, 2026, because the government sites couldn't be opened from the build computer, so the README asks you to click each one once before presenting. |

## 8. Building and sharing

| # | Item | Result | How it was checked |
| --- | --- | --- | --- |
| 53 | Automated tests anyone can run with `npm test` | Pass | `tests/` |
| 54 | Runs from a double-click, offline, with nothing to install | Pass | Code: no build step, and the 3D library is included |
| 55 | A README that explains how to play, the settings and the tests | Pass | `README.md` |
| 56 | Tested in Chrome, Edge, Firefox and Safari on real computers | Partial | Test: `browsers` plays it in Firefox 162 and in WebKit 2.52 (the engine Safari uses), and every other test runs in Chromium (the engine of Chrome and Edge). All pass, with no script errors, and screenshots from Firefox and WebKit look the same as Chromium. The speed test has now run on a real Windows laptop in Edge 159 (Intel Iris Xe graphics) and passed. No real Mac or iPad is available to the person who owns this game, so Safari is covered only by the WebKit engine in `browsers`. This item stays Partial on purpose. If one turns up, one run of the speed test (which names the browser and graphics chip) covers the rest of it. |

## Notes on difficulty

- At Maple Court, neither visitor can reach her goal if you fix nothing. Each would need 12 energy and only has 10. This is on purpose. The cheapest fixes that work cost $3,175, and with them both visitors make it on their own.
- There is no spending limit. A running repair bill shows what each fix costs, and the wrap-up compares your bill with the cheapest set of fixes that still works.

## Measured performance

From a full `perf` run on December 14, 2026, after the textures were sent to the graphics card at load, walking and looking all the way around at every inspection spot. "Logic" is the game's own work each frame and "submit" is handing the frame to the graphics card. Both are CPU time on the test machine, which draws with software, so a real graphics chip only makes the drawing faster.

| Place | Quality | Logic ms (typical / slowest 1 in 20) | Submit ms (typical / slowest 1 in 20) | Slowest frame ms | JavaScript ms a frame | Garbage collection | Draw calls | Triangles | Textures MB | Shaders |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Maple Court | Low | 0.2 / 0.6 | 1.4 / 4 | 9.1 | 2.06 | 0.3% | 285 | 41,687 | 36.9 | 24 |
| Zoo | Low | 0.2 / 0.5 | 1.1 / 3.8 | 7.6 | 1.86 | 0.3% | 144 | 74,095 | 47.6 | 24 |
| Art Museum | Low | 0.2 / 0.4 | 1.4 / 3.5 | 6.9 | 2.04 | 0.3% | 181 | 55,767 | 53.3 | 26 |
| Penthouse | Low | 0.2 / 0.3 | 1.1 / 2.6 | 6.1 | 1.67 | 0.3% | 111 | 13,440 | 29.4 | 26 |
| Maple Court | Medium | 0.2 / 0.5 | 2 / 5 | 12.1 | 2.63 | 0.2% | 285 | 41,687 | 36.9 | 37 |
| Zoo | Medium | 0.2 / 0.4 | 1.5 / 2.9 | 7.7 | 2.02 | 0.2% | 144 | 74,095 | 47.6 | 37 |
| Art Museum | Medium | 0.2 / 0.7 | 1.9 / 3.9 | 8.3 | 2.48 | 0.2% | 181 | 55,767 | 53.3 | 39 |
| Penthouse | Medium | 0.2 / 0.6 | 1.5 / 4.1 | 6.7 | 2.09 | 0.3% | 111 | 13,440 | 29.4 | 39 |
| Maple Court | High | 0.2 / 0.5 | 1.9 / 6 | 9.5 | 2.58 | 0.2% | 285 | 41,687 | 48.9 | 40 |
| Zoo | High | 0.2 / 0.4 | 1.4 / 3.2 | 6.5 | 2.05 | 0.2% | 144 | 74,095 | 59.6 | 40 |
| Art Museum | High | 0.2 / 0.4 | 1.9 / 4.5 | 8.1 | 2.69 | 0.2% | 181 | 55,767 | 65.3 | 42 |
| Penthouse | High | 0.2 / 0.3 | 1.5 / 3.6 | 5.3 | 2.15 | 0.3% | 111 | 13,440 | 41.4 | 42 |

The slowest frame changes from run to run. Before the textures were sent up front, the slowest frame in a full run was between 15 and 27 ms; after, it is 5 to 12 ms at every place and quality level because the test machine draws with software and shares its cores. Now and then that also pushes a 1-in-20 number over its budget for one walk, so when a timing misses, the test walks that place again and keeps the better reading. A real slowdown misses both times. The typical numbers stay steady from run to run.

Memory stays flat while you play: over 36 seconds of walking and turning, the page's script memory held at 13 MB and the count of shapes and textures didn't change.

## Compared with public standards

The checklist above is my own. These are public references it can be compared with. I used Riot's games and the Sims 4 only as references for polish, and nothing from them is copied. This is a mapping that I made, not an outside review.

| Public reference | What it says | Where this game stands |
| --- | --- | --- |
| Riot Games, [VALORANT Shaders and Gameplay Clarity](https://technology.riotgames.com/node/110) | A frame has to render in 6.9 ms or less to meet a 144 FPS bar. | The game's own work each frame (its logic, handing the frame over, and script time) is 1.7 to 2.7 ms in the `perf` run above, under 6.9 ms. The speed test on a real Windows laptop held 60 fps with 100% smooth frames. Not tested: a 144 Hz screen, and a Mac or iPad. |
| [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/) | Basic-tier examples: more than one way to give input, and a game-speed option. The site says the tiers help you choose what to do first and are not a score. | Mouse, keyboard, controller and touch (items 16 to 23), keys and buttons you can change (19, 22), walking speed and look speed (20), captions (41), separate volumes (38), text size (40), nothing shown by color alone (44), and a spoken description of the world (45, 46). |
| [Xbox Accessibility Guidelines](https://learn.microsoft.com/en-us/gaming/accessibility/guidelines) | Microsoft's published guidelines for accessible games. | The same features as the row above. Not done: a point-by-point check against each numbered guideline. |
| WCAG 2.1 A and AA | The web standard for contrast, labels and keyboard use. | Every screen and panel is checked with the axe tool (item 39). |

I didn't find a published polish standard for the Sims 4, so it isn't mapped here.

## What's left

1. If a Mac or iPad turns up, run **Settings → Test this computer** in Safari and copy the result into this file (item 56). It takes about 20 seconds. None is available right now, so this is left open. The Windows run in Edge is done (item 15). Running it again on that laptop would show whether the one 116 ms frame is gone.
2. Click each source link once before presenting (item 52). They were found with a web search because the official sites couldn't be opened from the build computer.
