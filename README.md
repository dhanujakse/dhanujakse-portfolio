# The Lost Grove: Dhanuja K S E's portfolio

An interactive 3D portfolio. A small bird flies through the ruins of a lost forest civilization. Each ruin wakes up when the bird lands on it and opens one part of the story: education, skills, experience, projects, research, leadership, achievements and contact.

A plain version of the portfolio is at `classic.html`.

## Run it locally

The site uses JavaScript modules, so it has to be served over HTTP. Opening `index.html` directly from disk will not work.

```
python -m http.server 8000
```

Then open http://localhost:8000.

## Controls

- **← / →** or the on-screen arrows: fly to the previous or next ruin
- Click a ruin, or a dot on the map, to fly straight to it
- **Esc** closes the panel; swipe left or right on phones

## Editing

- **Text:** `js/game/content.js`
- **Ruin positions, camera angles, model sizes:** `js/game/config.js`
- **3D models:** put `.glb` files in `assets/models/` using the names in `assets/models/CHECKLIST.md`. They replace the placeholder shapes automatically.

Built with [three.js](https://threejs.org) (bundled in `vendor/three`, MIT license).
