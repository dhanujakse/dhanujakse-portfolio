# "The Lost Grove": Game Portfolio Plan (v2: lost civilization theme)

Deep inside an ancient forest lie the ruins of a forgotten civilization: mossy temples, carved stones, roots wrapped around broken pillars, and runes that still glow. A small bird is the guide. It flies from branch to branch through the canopy. Each ruin it lands on wakes up: the runes light up, dust and leaves swirl, and a panel opens with one chapter of Dhanuja's story. The visitor can fly forward or back at any time.

The story idea: **each ruin holds a piece of knowledge, and the visitor uncovers Dhanuja's journey by bringing the ruins back to life.**

---

## 1. The world

**Layout: "Hidden Valley Loop"** (recommended). A round forest valley shaped like a bowl, ringed by huge trees and cliffs, with a river through the middle. The 9 ruins sit in a loop around the valley. The bird flies a winding path between giant branches, arches and roots. A loop works like the globe idea (keep going forward and you come back to the start), but it feels much more like being *inside* a forest.

Other options:
- **Jungle globe:** a small round planet covered in jungle, with ruins around it (the first idea, re-themed). Easier to show everything at once, but less "inside the forest".
- **Forest island:** a jungle island floating in mist. Good intro shot, middle ground.

### The 9 ruins

| # | Stop | Ruin (landmark) | When the bird lands | Panel content |
|---|------|-----------------|---------------------|---------------|
| 0 | **The Elder Tree** (start) | Giant ancient tree with a nest in a hollow, carved stone face in the bark | Eyes in the bark glow, fireflies rise | Name, title, bio, counters, Resume |
| 1 | **Temple of Learning** | Overgrown stone library or temple with steps and pillars | Doors grind open, light spills out | Education: SRM MCET, B.E. CSE (Honours, Cybersecurity), 8.64 CGPA, coursework |
| 2 | **Rune Stones** | Circle of 4 carved standing stones or totems | Each stone lights its runes in turn | Skills: Programming, Frameworks, AI/ML, Tools & Cloud. Tap a stone to see its skills |
| 3 | **The Five Shrines** | 5 small shrines or huts along a stone path | Lanterns light one by one in date order | Experience timeline: Pratinik, Edunet, Pi Bi, Adroit, Dotcom |
| 4 | **The Ancient Forge** | Ruined workshop with old machines and glowing crystals | Gears turn, crystals hum | Projects: Shuddhikaar, Contamination Detection, Hall Harmony, JanVaani + gallery |
| 5 | **Star Observatory** | Stone sky dial / observatory tower with rings | Rings rotate, star map glows | Research: CIFNet-Pest paper |
| 6 | **Watchtower** | Tall ruined temple tower with a beacon on top | Beacon fire lights up | Leadership: Cyber Nexus, DashRudhra, EAIx |
| 7 | **Relic Vault** | Hidden vault with golden relics on altars | Vault opens, gold glints | Awards (8) + certifications (9) |
| 8 | **Messenger Shrine** (end) | Small shrine with a perch and message scrolls | Messenger birds take off | Email, LinkedIn, GitHub, Resume |

### Life in the forest (makes it feel alive)
- Fireflies, falling leaves, pollen in light beams, butterflies.
- Wildlife (optional animated models): monkeys on ruins, a deer by the river, other birds.
- A river with a small waterfall, mist low to the ground, swaying ferns and vines.
- **God rays** of sun through the canopy (very important for this theme).
- Glowing runes (teal or amber) on ruins: dim before the visit, bright after.

---

## 2. How it plays (same as before)

- **Next / Back:** `→` / `←`, `D` / `A`, on-screen buttons, swipe.
- **Map:** a small "ancient map" in the corner with 9 rune marks. Click one to fly straight there.
- Clicking a ruin in the world also flies there.
- **Flight:** take off, then a smooth curved flight between trees and under arches with banking and gliding, then landing with a flare and leaf puff. The ruin "wakes up" and the panel opens.
- **Discovered ruins stay lit.** By the end the whole valley glows. That gives a small sense of progress.
- `Esc` closes the panel. Resume and Classic view are always on screen.

---

## 3. Look and feel

- **Art style:** **stylized** (hand-painted / low-poly look), not photo-realistic. It looks magical, runs smoothly on phones, and it is much easier to find models that match each other.
- **Colors:** deep forest greens, moss, warm sandstone, gold relics, glowing teal or amber runes, and soft golden light shafts.
- **Lighting:** warm sun through the canopy, cool shadows, light fog with depth, bloom only on runes, fire and crystals.
- **Panels:** **dark frosted glass** with a thin gold rune border and a soft glow. They feel ancient but stay easy to read. Headings in a carved style serif font (for example Cinzel); body text in Inter.
- **Day / night toggle:** night has a moonlit valley, bright runes, many fireflies and glowing torches.
- **Sound (muted by default):** forest ambience, distant birds, a soft wind chime or stone rumble when a ruin wakes, and a gentle flap on takeoff.

---

## 4. Tech

- **Three.js** + **GSAP**, saved in the project, no build step, GitHub Pages friendly.
- Models: **GLB** collected by Dhanuja's friend (see `assets/models/CHECKLIST.md`). I compress them (meshopt / Draco + KTX2 textures) and load them in stages: first what is near the start, the rest in the background.
- Code-made: terrain bowl, river and waterfall shader, fog, god rays, fireflies, leaves, rune glow, path spline, camera, panels.
- Bird: a collected animated bird if a good one is found (needs fly / glide / idle). Otherwise I build one in code.
- All text lives in one file: `js/data/content.js`.

### Files
```
index.html, css/game.css
js/main.js
js/data/content.js
js/world/  terrain.js, river.js, foliage.js, ruins.js, path.js, life.js (animals, fireflies)
js/bird/   bird.js, flight.js
js/camera/ follow.js
js/fx/     godrays.js, particles.js, runeGlow.js
js/ui/     panel.js, map.js, hud.js, loader.js
js/audio/  sound.js
assets/models/ (GLB), assets/textures/, assets/audio/
classic/   (current site, kept as a backup)
```

---

## 5. Smoothness targets

- 60 fps on a laptop, 30+ fps on a mid-range phone.
- Total download under about 30 MB. Each model under 5 MB, textures at 1–2K max.
- Trees, ferns and rocks are instanced. Far-away objects switch to simpler versions.
- Adaptive quality: drop god rays, then shadows, then resolution if fps falls.
- Reduced-motion mode, a no-WebGL fallback to the classic site, and mobile bottom-sheet panels.

---

## 6. Build phases

1. **Foundation:** move the current site to `/classic`, set up Three.js, `content.js`, valley terrain, light, fog, sky.
2. **Bird + path:** bird and flight loop between 9 stops with stand-in blocks. Next / Back / map.
3. **Ruins + forest:** drop in collected models, scatter trees and ferns, river and waterfall.
4. **Panels:** all content panels, the ancient map, resume.
5. **Magic:** rune glow wake-up, god rays, fireflies, leaves, day/night, sound, intro.
6. **Mobile + speed:** compression, adaptive quality, fallback.
7. **Deploy.**

Phases 1–2 do not need the models, so the build can start while the models are being collected.

---

## 7. Decisions

1. Layout: **Hidden Valley Loop** (recommended), jungle globe, or floating island?
2. Style: **stylized** (recommended) or realistic?
3. Bird: keep the cute blue bird, or a forest bird (for example a hornbill, kingfisher or a glowing spirit bird)?
4. Rune glow color: teal, amber, or both?
