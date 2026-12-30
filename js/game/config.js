// World layout. Each stop is one ruin on the loop around the valley.
// angle: degrees around the valley centre, radius: distance from centre.
// model: file name in assets/models/ (without .glb). If the file is missing, a placeholder is built in code.
// height: how tall the model is scaled to. cam: how the camera frames the ruin when the bird lands.

export const STOPS = [
  { key: 'nest',         name: 'The Elder Tree',      short: 'Start',        angle: 17,  radius: 44, model: 'elder_tree',       height: 22, glow: 'amber', cam: { dist: 19, height: 6.5, yaw: 0.35, focusY: 8.5 } },
  { key: 'education',    name: 'Temple of Learning',  short: 'Education',    angle: 57,  radius: 40, model: 'temple_learning',  height: 10, glow: 'teal',  cam: { dist: 22, height: 7,   yaw: -0.3, focusY: 5.8 } },
  { key: 'skills',       name: 'The Rune Stones',     short: 'Skills',       angle: 97,  radius: 46, model: 'rune_stone',       height: 5.5, glow: 'teal', cam: { dist: 17, height: 7,   yaw: 0.25, focusY: 2.8 } },
  { key: 'experience',   name: 'The Five Shrines',    short: 'Experience',   angle: 137, radius: 42, model: 'shrine',           height: 4.5, glow: 'amber', cam: { dist: 22, height: 9,  yaw: -0.2, focusY: 2.5 } },
  { key: 'projects',     name: 'The Ancient Forge',   short: 'Projects',     angle: 177, radius: 47, model: 'forge',            height: 9,  glow: 'amber', cam: { dist: 22, height: 7.5, yaw: 0.45, focusY: 4 } },
  { key: 'research',     name: 'The Star Observatory',short: 'Research',     angle: 217, radius: 41, model: 'observatory',      height: 12, glow: 'teal',  cam: { dist: 21, height: 7,   yaw: -0.35, focusY: 5.5 } },
  { key: 'leadership',   name: 'The Watchtower',      short: 'Leadership',   angle: 257, radius: 45, model: 'watchtower',       height: 17, glow: 'amber', cam: { dist: 26, height: 8,   yaw: 0.3, focusY: 10 } },
  { key: 'achievements', name: 'The Relic Vault',     short: 'Achievements', angle: 297, radius: 43, model: 'vault',            height: 8,  glow: 'amber', cam: { dist: 19, height: 6,   yaw: -0.25, focusY: 3.5 } },
  { key: 'contact',      name: 'The Messenger Shrine',short: 'Contact',      angle: 337, radius: 46, model: 'messenger_shrine', height: 6,  glow: 'teal',  cam: { dist: 16, height: 5.5, yaw: 0.3, focusY: 3 } },
];

export const GLOW = { teal: 0x49f2d6, amber: 0xffb347 };

// Forest models. Each list is tried in order; any file that exists is used, otherwise placeholders.
export const FOREST_MODELS = {
  trees: ['tree_1', 'tree_2', 'tree_3', 'tree_4'],
  palms: ['palm'],
  ferns: ['fern'],
  bushes: ['bush'],
  rocks: ['rocks'],
  pillars: ['pillar_broken'],
  arches: ['arch'],
  statues: ['statue'],
  walls: ['wall_ruin'],
};

export const WORLD = {
  valleyRadius: 66,   // flat-ish floor
  rimRadius: 108,     // top of the cliffs
  waterLevel: -1.05,
  flightHeight: 6.5,  // typical height of the peacock between stops
};

export function stopPosition(stop) {
  const a = (stop.angle * Math.PI) / 180;
  return { x: Math.cos(a) * stop.radius, z: Math.sin(a) * stop.radius };
}
