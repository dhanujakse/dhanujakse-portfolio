import { canvasTexture } from './util.js';

// Modern line icons on a 24 x 24 grid. The same set glows on the ruins and labels the panels.
export const ICONS = {
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14',
  layers: 'M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5M3 16.5l9 5 9-5',
  chip: 'M7 7h10v10H7zM10.5 10.5h3v3h-3zM9.5 3v4M14.5 3v4M9.5 17v4M14.5 17v4M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4',
  shield: 'M12 3l8 3v6c0 4.6-3.3 7.8-8 9.2C7.3 19.8 4 16.6 4 12V6zM8.5 12l2.6 2.6 4.6-5',
  cloud: 'M7 18.5a4.3 4.3 0 01-.6-8.6 5.8 5.8 0 0111.2-.9A4.8 4.8 0 0117.5 18.5z',
  cap: 'M2 9.5L12 5l10 4.5L12 14zM6 11.8V17c3.2 2.4 8.8 2.4 12 0v-5.2M22 9.5v6',
  book: 'M12 6.5C9.5 4.7 6 4.4 3 5v13.5c3-.6 6.500-.3 9 1.500 2.500-1.800 6-2.100 9-1.500V5c-3-.6-6.500-.3-9 1.500zM12 6.500V20',
  bulb: 'M9 17.500h6M10 21h4M8.800 14.800A6.300 6.300 0 1115.200 14.800c-.6.6-.9 1.500-.9 2.700H9.700c0-1.200-.3-2.100-.9-2.700z',
  user: 'M12 12a4.200 4.200 0 100-8.400 4.200 4.200 0 000 8.400zM4 20.500c.8-4 4-6 8-6s7.200 2 8 6',
  spark: 'M12 3l2.200 6.800L21 12l-6.800 2.200L12 21l-2.200-6.800L3 12l6.800-2.200z',
  briefcase: 'M3 8h18v11.500H3zM8.500 8V4.500h7V8M3 13h18M12 11.800v2.400',
  chart: 'M4 4v16h16M8 16v-4M12.500 16V8M17 16v-6.500',
  rocket: 'M12 2.500c3.600 2.600 5 6.200 4.200 11.500H7.800C7 8.700 8.400 5.100 12 2.500zM7.800 11L4.500 14.500V18l3.300-2M16.200 11l3.300 3.500V18l-3.300-2M10 17.500l2 4 2-4M12 7.500v2.500',
  gear: 'M12 8.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100',
  atom: 'M12 10.800a1.200 1.200 0 100 2.400 1.200 1.200 0 000-2.400zM12 8c5.500 0 10 1.800 10 4s-4.500 4-10 4-10-1.800-10-4 4.500-4 10-4zM15.460 10c2.750 4.760 3.440 9.560 1.540 10.660s-5.710-1.900-8.460-6.660S5.100 4.440 7 3.340s5.710 1.900 8.460 6.660z',
  flask: 'M9 3h6M10 3v6l-5.500 9.500A1.700 1.700 0 006 21h12a1.700 1.700 0 001.500-2.500L14 9V3M7.500 15h9',
  search: 'M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM15.300 15.300L21 21',
  flag: 'M5 21.500V3.500M5 4.500h13l-3 4 3 4H5',
  people: 'M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM2.500 19.500c.5-3.700 3-5.500 6.500-5.500s6 1.800 6.500 5.500M16 4.500a3.300 3.300 0 010 6.200M18 14.300c2 .7 3.200 2.500 3.500 5.200',
  trophy: 'M7 4h10v5.500a5 5 0 01-10 0zM7 5.500H3.500c0 3.500 1.200 5.200 4 5.500M17 5.500h3.500c0 3.500-1.200 5.200-4 5.500M12 14.500V18M8 20.500h8M9.500 18h5',
  medal: 'M12 10a5.500 5.500 0 100 11 5.500 5.500 0 000-11zM8.500 11L5.500 3h4l2.500 6.500L14.500 3h4l-3 8M12 13.500v4',
  star: 'M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200-5.600-3.100L6.400 20l1.200-6.200L3 9.500l6.300-.8z',
  mail: 'M3 5.500h18v13H3zM3.500 6.500L12 13l8.500-6.500',
  phone: 'M7.500 3.500l2.500 5-2.200 1.800c1.100 2.500 3 4.400 5.500 5.500l1.800-2.200 5 2.500c0 3-1.600 4.500-4.100 4.500C9.500 20 4 14.500 3.500 8c0-2.900 1.500-4.500 4-4.500z',
  link: 'M10 14.500a4 4 0 005.700.300l3.800-3.800a4 4 0 00-5.700-5.700l-1.500 1.500M14 9.500a4 4 0 00-5.700-.300L4.500 13a4 4 0 005.700 5.700l1.500-1.500',
};

// which icons belong to which ruin
export const STOP_ICONS = {
  nest: ['user', 'spark', 'bulb', 'code'],
  education: ['book', 'cap', 'bulb', 'shield'],
  skills: ['code', 'layers', 'chip', 'cloud'],
  experience: ['briefcase', 'chart', 'code', 'gear'],
  projects: ['rocket', 'code', 'chip', 'gear'],
  research: ['flask', 'atom', 'search', 'chart', 'bulb'],
  leadership: ['flag', 'people', 'star', 'spark'],
  achievements: ['medal', 'trophy', 'star', 'spark'],
  contact: ['mail', 'phone', 'link', 'user'],
};

export const iconSvg = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function drawIcon(g, name, cx, cy, size, width = 1.7) {
  g.save();
  g.translate(cx - size / 2, cy - size / 2); g.scale(size / 24, size / 24);
  g.lineWidth = width; g.lineCap = g.lineJoin = 'round';
  g.stroke(new Path2D(ICONS[name]));
  g.restore();
}

// one glowing icon
export function iconTexture(name, color = '#ffffff') {
  return canvasTexture(256, 256, (g, w) => {
    g.strokeStyle = color; g.shadowColor = color; g.shadowBlur = 16;
    drawIcon(g, name, w / 2, w / 2, 190, 1.9);
  });
}

// the circle of light on the ground: thin rings, fine ticks and the icons of that ruin
export function iconRingTexture(names) {
  return canvasTexture(1024, 1024, (g, w) => {
    const c = w / 2, ring = (r, line, from = 0, to = Math.PI * 2) => { g.lineWidth = line; g.beginPath(); g.arc(c, c, w * r, from, to); g.stroke(); };
    g.strokeStyle = '#ffffff'; g.lineCap = 'round';
    ring(0.475, 8); ring(0.352, 3);
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      ring(0.325, 9, a + 0.12, a + Math.PI * 2 / n - 0.12);
      g.save(); g.translate(c + Math.cos(a) * w * 0.413, c + Math.sin(a) * w * 0.413); g.rotate(a - Math.PI / 2);
      drawIcon(g, names[i % names.length], 0, 0, 84);
      g.restore();
      for (let k = 1; k < 8; k++) { // ticks between two icons
        if (k < 2 || k > 6) continue;
        const b = a + (k / 8) * (Math.PI * 2 / n), r0 = w * (k === 4 ? 0.392 : 0.403), r1 = w * (k === 4 ? 0.434 : 0.423);
        g.lineWidth = 4; g.beginPath(); g.moveTo(c + Math.cos(b) * r0, c + Math.sin(b) * r0); g.lineTo(c + Math.cos(b) * r1, c + Math.sin(b) * r1); g.stroke();
      }
    }
  });
}
