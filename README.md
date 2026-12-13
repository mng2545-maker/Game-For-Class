# Game For Class

A small browser game built with plain HTML, CSS and JavaScript. No build step and no dependencies.

## Star Catcher

Move the paddle to catch falling stars and dodge the rocks. You have 3 lives, and the game speeds up the longer you survive. Your best score is saved in the browser.

### Play

Open `index.html` in any modern browser, or serve the folder locally:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

### Controls

| Input | Action |
| --- | --- |
| Left / Right arrows or A / D | Move |
| Drag (mouse or touch) | Move |
| Space or tap | Start / restart |

## Project layout

| File | Purpose |
| --- | --- |
| `index.html` | Page and canvas |
| `style.css` | Styling |
| `game.js` | Game loop, input, drawing |

## Ideas for next steps

- Add sound effects
- Add power-ups (slow motion, extra life)
- Add levels or a difficulty setting
