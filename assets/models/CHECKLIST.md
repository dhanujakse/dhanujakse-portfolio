# 3D model collection list: Lost Civilization in the Forest

Save every model into this folder (`assets/models/`) using the **Save as** name.

**How adding a model works:** the game already runs with stand-in shapes for everything. When a `.glb` file with one of the names below is in this folder, the game uses it automatically after you refresh the page. You don't need to change any code. If a ruin comes out too big or too small, change its `height` number in `js/game/config.js`.

## Rules (please read first)

1. **One art style only.** Pick **stylized / low-poly / hand-painted** and stay with it. Mixing realistic models with cartoon ones is the main thing that makes a scene look cheap. If possible, take several models from the **same pack or the same creator**.
2. **Format:** **GLB / glTF** is best. FBX or OBJ is OK: I'll convert it. Include the textures if they are separate files.
3. **Size:** each model under **5 MB** if possible, textures 2K or smaller. Big files make the site slow. I'll compress them, but smaller is better to start with.
4. **License:** take **CC0** (free to use) or **CC-BY** (free, credit needed) models. For paid or marketplace models, check that the license allows use on a **public website or real-time app**. Write the creator's name and link next to each model in the table below, so I can put a credits line in the site.
5. **Animated models** (bird, animals): check that they really contain the animations (fly, idle, walk). Many sites show this in the viewer.

## Where to look

- **Sketchfab**: search, then turn on the *Downloadable* filter and choose a CC0 / CC-BY license
- **Poly Pizza**: free low-poly models
- **Quaternius** and **Kenney**: free CC0 packs; good for nature, ruins and animals
- **Fab** (fab.com): many free and paid stylized packs
- **itch.io**: search "stylized ruins 3D", "low poly jungle"

Good search words: *stylized ruins, ancient temple low poly, jungle temple, mossy ruins, stone pillar broken, totem, rune stone, ancient library, watchtower ruin, treasure chest gold, stylized jungle trees, giant tree hollow, ferns pack, vines, animated bird flying, low poly monkey animated.*

## A. The 9 ruins (most important)

| Done | Save as | Look for | Credit (creator + link) |
|---|---|---|---|
| [ ] | `elder_tree.glb` | Giant old tree (hollow trunk or big roots). A nest I can add | |
| [ ] | `temple_learning.glb` | Overgrown temple or library with steps and pillars | |
| [ ] | `rune_stone.glb` | Carved standing stone or totem (I'll use it 4 times) | |
| [ ] | `shrine.glb` | Small ruined shrine or hut (I'll use it 5 times and tint each one). Up to 5 different ones is even better: `shrine_1` … `shrine_5` | |
| [ ] | `forge.glb` | Ancient workshop / forge / ruined building with machines | |
| [ ] | `observatory.glb` | Stone tower, sundial, astrolabe, or round ruin with rings | |
| [ ] | `watchtower.glb` | Tall ruined tower or temple tower | |
| [ ] | `vault.glb` | Treasure room, altar, or stone gateway with chests | |
| [ ] | `messenger_shrine.glb` | Small shrine, well, or stone post (a perch I can add) | |

## B. Forest (needed to fill the valley)

| Done | Save as | Look for |
|---|---|---|
| [ ] | `tree_1.glb` … `tree_4.glb` | 3–4 different jungle / forest trees |
| [ ] | `palm.glb` | Palm or tropical tree |
| [ ] | `fern.glb`, `bush.glb` | Ferns and bushes |
| [ ] | `rocks.glb` | Mossy rocks (a pack is fine) |
| [ ] | `vines.glb` | Hanging vines or roots |
| [ ] | `mushrooms.glb`, `flowers.glb` | Small ground details (optional) |

## C. Ruin pieces (scattered around for atmosphere)

| Done | Save as | Look for |
|---|---|---|
| [ ] | `pillar_broken.glb` | Broken stone pillar |
| [ ] | `arch.glb` | Stone archway (the bird flies through these) |
| [ ] | `stairs.glb` | Stone steps |
| [ ] | `wall_ruin.glb` | Broken wall piece |
| [ ] | `statue.glb` | Ancient statue or stone head |
| [ ] | `bridge.glb` | Old stone or rope bridge (over the river) |
| [ ] | `torch.glb` | Wall torch or brazier |

## D. Creatures

| Done | Save as | Look for |
|---|---|---|
| [ ] | `bird.glb` | **Animated** bird: fly / flap, glide, idle (perched). If none is good, I build the bird in code |
| [ ] | `monkey.glb` | Animated monkey (optional) |
| [ ] | `deer.glb` | Animated deer (optional) |
| [ ] | `butterfly.glb` | Butterfly (optional; I can make these in code) |

## E. Relics (for the vault and panels)

| Done | Save as | Look for |
|---|---|---|
| [ ] | `chest.glb` | Treasure chest |
| [ ] | `idol.glb` | Golden idol or relic |
| [ ] | `scroll.glb` | Scroll or stone tablet |
| [ ] | `crystal.glb` | Glowing crystal |

## Made in code (no models needed)
Terrain, river, waterfall, fog, god rays, fireflies, falling leaves, rune glow, sky, stars, moon, the flight path, and the panels.

**Minimum to look good:** all of **A** plus `tree_1`–`tree_3`, `fern`, `rocks`, `pillar_broken` and `arch`. Everything else adds polish.
