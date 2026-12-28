# ABOVE Fishing Map

```
index.html
css/style.css
js/app.js
js/swim.js      fish movement
js/play.js      fishing and oyster mini games
js/rules.js     catch roll formulas
api/play.json   pearl odds, bite and reel settings
api/fish.json   fish stats and images
api/rods.json   rods and images
api/map.json    zones, catch weights, positions, recommended spots
images/Fishes/  fish pictures (small/ holds 128px copies for the map; add one for each new fish)
images/Rods/    rod pictures
images/icon/      interface icons (SVG)
images/metadata/  link preview image and site icon
```

To change content, edit the files in `api/`. Rod pictures are set by each rod's `image` in `api/rods.json`.

The site must be served over http (GitHub Pages is fine); opening index.html straight from disk will not load the data.
For a local preview run `python -m http.server`.

The link preview tags in `index.html` use the full `https://van1a.github.io/AboveFishes/` address. Change it if the site moves.
