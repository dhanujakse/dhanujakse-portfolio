import { CONTENT, PROFILE } from './content.js?v=5';
import { iconSvg } from './icons.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ext = url => /^https?:|^mailto:/.test(url) || /\.(pdf|jpe?g|png|html)$/i.test(url);
const link = (url, label, cls = 'btn') => `<a class="${cls}" href="${esc(url)}"${ext(url) ? ' target="_blank" rel="noopener"' : ''}>${esc(label)}</a>`;
const chips = (list, cls = 'chip') => `<div class="chips">${list.map(x => `<span class="${cls}">${esc(x)}</span>`).join('')}</div>`;

const ICON = {
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  soundOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" fill="currentColor"/></svg>',
  scroll: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10a2 2 0 012 2v14a2 2 0 01-2 2H7m0-18a2 2 0 00-2 2v1h4V5a2 2 0 00-2-2zm0 0v18m0 0a2 2 0 01-2-2v-1h4v1a2 2 0 01-2 2zM10 8h6M10 12h6M10 16h4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
};

// ---------- panel renderers ----------
const R = {
  nest(c) {
    return `
      ${c.image ? `<button class="shot about-photo" data-img="${esc(c.image)}" aria-label="Open photo of ${esc(PROFILE.name)}"><img src="${esc(c.image)}" alt="${esc(PROFILE.name)}" loading="eager"></button>` : ''}
      <p class="lead">${esc(c.subtitle)}</p>
      ${c.paragraphs.map(p => `<p>${esc(p)}</p>`).join('')}
      <blockquote>${esc(c.quote)}</blockquote>
      <div class="stats">${c.stats.map(s => `<div class="stat"><strong>${esc(s.value)}</strong><span>${esc(s.label)}</span></div>`).join('')}</div>
      <div class="actions">
        ${link(PROFILE.resume, 'Download Resume', 'btn btn-gold')}
        ${link(PROFILE.linkedin, 'LinkedIn')}
        ${link(PROFILE.github, 'GitHub')}
        <a class="btn" href="classic.html">Classic portfolio</a>
      </div>
      <p class="tip">Use the arrows below (or ← → keys) to follow the peacock through the ruins.</p>`;
  },
  education(c) {
    return `
      <div class="card feature">
        <div class="card-kicker">Institution</div>
        <h3>${esc(c.institution)}</h3>
        <p>${esc(c.degree)}<br><span class="muted">${esc(c.honours)}</span></p>
        <div class="row-stats">
          <div><strong class="big">${esc(c.cgpa)}</strong><span>CGPA</span></div>
          <div><strong class="big">${esc(c.graduation)}</strong><span>Graduation</span></div>
        </div>
      </div>
      <h4>Relevant coursework</h4>
      ${chips(c.coursework)}`;
  },
  skills(c) {
    return `
      <div class="tabs" role="tablist">
        ${c.groups.map((g, i) => `<button role="tab" class="tab${i ? '' : ' active'}" data-skill="${i}" aria-selected="${!i}"><span class="tab-icon">${iconSvg(g.icon)}</span>${esc(g.name)}</button>`).join('')}
      </div>
      ${c.groups.map((g, i) => `<div class="tabpanel${i ? '' : ' active'}" data-skillpanel="${i}" role="tabpanel">${chips(g.items, 'chip chip-lg')}</div>`).join('')}
      <p class="tip">Tap a glowing stone in the world to read it.</p>`;
  },
  experience(c) {
    const ordered = c.items.map((e, i) => ({ e, i })).reverse();
    return `<ol class="timeline">${ordered.map(({ e, i }, pos) => `
      <li class="tl-item open" data-exp="${i}" style="--tl-i:${pos}">
        <button class="tl-head" aria-expanded="true">
          <span class="tl-dot"></span>
          <span class="tl-main"><strong>${esc(e.role)}</strong><span>${esc(e.company)}</span></span>
          <span class="tl-meta"><span class="tl-date">${esc(e.dates)}</span><span class="tl-chev" aria-hidden="true">▾</span></span>
        </button>
        <div class="tl-body">
          <p>${esc(e.summary)}</p>
          <ul>${e.highlights.map(h => `<li>${esc(h)}</li>`).join('')}</ul>
          ${chips(e.tech)}
          <div class="actions">
            ${link(e.details, 'Full details')}
            ${e.certificate ? link(e.certificate, 'Certificate') : `<span class="badge">${esc(e.status)}</span>`}
          </div>
        </div>
      </li>`).join('')}</ol>`;
  },
  projects(c) {
    return `<div class="projects">${c.items.map(p => `
      <article class="card project">
        ${p.images.length ? `<div class="shots">${p.images.map((src, i) => `<button class="shot" data-img="${esc(src)}" aria-label="Open ${esc(p.name)} image ${i + 1}"><img src="${esc(src)}" alt="${esc(p.name)} screenshot ${i + 1}" loading="lazy"></button>`).join('')}</div>` : ''}
        <div class="card-kicker">${esc(p.tag)}</div>
        <h3>${esc(p.name)}</h3>
        <p class="muted small">${esc(p.note)}</p>
        <p>${esc(p.summary)}</p>
        <ul class="metrics">${p.metrics.map(m => `<li>${esc(m)}</li>`).join('')}</ul>
        ${chips(p.tech)}
        <div class="actions">${p.links.map(l => link(l.url, l.label)).join('')}</div>
      </article>`).join('')}</div>`;
  },
  research(c) {
    return `
      <div class="card feature">
        <span class="badge">${esc(c.status)}</span>
        <h3 class="paper">${esc(c.paper)}</h3>
        <p class="muted small">${esc(c.authors)}</p>
      </div>
      <p>${esc(c.abstract)}</p>
      <h4>Method</h4>
      <ul>${c.methods.map(m => `<li>${esc(m)}</li>`).join('')}</ul>
      <h4>Results</h4>
      <div class="stats">${c.results.map(r => `<div class="stat"><strong>${esc(r.value)}</strong><span>${esc(r.label)}</span></div>`).join('')}</div>`;
  },
  leadership(c) {
    return c.items.map(l => `
      <div class="card">
        ${l.images && l.images.length ? `<div class="shots">${l.images.map((src, i) => `<button class="shot" data-img="${esc(src)}" aria-label="Open ${esc(l.org)} image ${i + 1}"><img src="${esc(src)}" alt="${esc(l.org)} photo ${i + 1}" loading="lazy"></button>`).join('')}</div>` : ''}
        <div class="card-kicker">${esc(l.dates)}</div>
        <h3>${esc(l.role)}</h3>
        <p class="muted">${esc(l.org)}</p>
        <p>${esc(l.text)}</p>
        ${l.highlights && l.highlights.length ? `<ul>${l.highlights.map(h => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
        ${l.link ? `<div class="actions">${link(l.link.url, l.link.label)}</div>` : ''}
      </div>`).join('');
  },
  achievements(c) {
    return `
      ${c.images && c.images.length ? `<div class="shots">${c.images.map((src, i) => `<button class="shot" data-img="${esc(src)}" aria-label="Open achievement photo ${i + 1}"><img src="${esc(src)}" alt="${esc(c.title)} photo ${i + 1}" loading="lazy"></button>`).join('')}</div>` : ''}
      <h4>Awards & competitions</h4>
      <ul class="awards">${c.awards.map(a => `
        <li><span class="medal ${esc(a.tier)}" aria-hidden="true"></span>
          <div><strong>${esc(a.rank)} · ${esc(a.event)}</strong><span class="muted small">${esc(a.text)}</span></div></li>`).join('')}</ul>
      <h4>Certifications</h4>
      <ul class="certs">${c.certifications.map(x => `<li><strong>${x.url ? link(x.url, x.name, '') : esc(x.name)}</strong><span class="muted small">${esc(x.issuer)}</span></li>`).join('')}</ul>`;
  },
  contact(c) {
    return `
      <p class="lead">${esc(c.text)}</p>
      <div class="contact-grid">
        <a class="contact-card" href="mailto:${esc(PROFILE.email)}"><span>Email</span><strong>${esc(PROFILE.email)}</strong></a>
        <a class="contact-card" href="tel:${esc(PROFILE.phoneHref)}"><span>Phone</span><strong>${esc(PROFILE.phone)}</strong></a>
        <a class="contact-card" href="${esc(PROFILE.linkedin)}" target="_blank" rel="noopener"><span>LinkedIn</span><strong>dhanuja-kse</strong></a>
        <a class="contact-card" href="${esc(PROFILE.github)}" target="_blank" rel="noopener"><span>GitHub</span><strong>dhanujakse</strong></a>
        <a class="contact-card" href="${esc(PROFILE.resume)}" target="_blank" rel="noopener"><span>Resume</span><strong>Download PDF</strong></a>
      </div>
      <button class="btn" data-copy="${esc(PROFILE.email)}">Copy email address</button>
      <p class="tip">That's the whole journey. Press → to fly back to the Elder Tree.</p>`;
  },
};

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // older browsers / non-secure pages
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;left:-999px';
    document.body.appendChild(ta); ta.select();
    let done = false;
    try { done = document.execCommand('copy'); } catch { done = false; }
    ta.remove();
    return done;
  }
}

export function createUI({ stops, onFly, onNext, onPrev, onSound, onNight, onClose, onSkillPick, isMobile }) {
  const root = document.getElementById('hud');
  root.innerHTML = `
    <header class="brand">
      <div class="brand-name">${esc(PROFILE.name)}</div>
      <div class="brand-sub">The Lost Grove · interactive portfolio</div>
    </header>
    <div class="top-actions">
      <a class="pill" href="${esc(PROFILE.resume)}" target="_blank" rel="noopener">${ICON.scroll}<span>Resume</span></a>
      <button class="icon-btn" id="btn-night" aria-label="Switch to night">${ICON.moon}</button>
      <button class="icon-btn" id="btn-sound" aria-label="Turn sound on" aria-pressed="false">${ICON.soundOff}</button>
      <a class="pill subtle" href="classic.html">Classic view</a>
    </div>
    <nav class="travel" aria-label="Travel between ruins">
      <button class="nav-btn" id="btn-prev" aria-label="Fly back">${ICON.prev}</button>
      <div class="stop-label" aria-live="polite">
        <span class="stop-count"></span>
        <strong class="stop-name"></strong>
        <span class="stop-short"></span>
      </div>
      <button class="nav-btn" id="btn-next" aria-label="Fly forward">${ICON.next}</button>
    </nav>
    <div class="map" aria-label="Map of the ruins"><svg viewBox="-60 -60 120 120"></svg></div>
    <aside class="panel" id="panel" role="dialog" aria-modal="false" aria-labelledby="panel-title" hidden>
      <div class="panel-head">
        <div><div class="panel-kicker"></div><h2 id="panel-title" tabindex="-1"></h2></div>
        <button class="icon-btn" id="btn-close" aria-label="Close panel">${ICON.close}</button>
      </div>
      <div class="panel-body"></div>
      <div class="panel-foot"><button class="text-btn" id="foot-prev"></button><button class="text-btn" id="foot-next"></button></div>
    </aside>
    <div class="hint" id="hint">← → fly &nbsp;·&nbsp; click a ruin &nbsp;·&nbsp; Esc closes</div>
    <div class="lightbox" id="lightbox" hidden><img alt=""><button class="icon-btn" aria-label="Close image">${ICON.close}</button></div>
    <div class="fade" id="fade"></div>`;

  const $ = s => root.querySelector(s);
  const panel = $('#panel'), body = $('.panel-body');
  const n = stops.length;
  let current = 0;

  // ---- map ----
  const svg = $('.map svg');
  const R0 = 44;
  const mapPos = s => { const a = (s.angle * Math.PI) / 180; return [Math.cos(a) * R0 * (s.radius / 46), Math.sin(a) * R0 * (s.radius / 46)]; };
  svg.innerHTML = `
    <circle class="map-ring" r="${R0}" />
    <circle class="map-river" r="0" />
    ${stops.map((s, i) => { const [x, y] = mapPos(s); return `
      <g class="map-node" data-i="${i}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" tabindex="0" role="button" aria-label="Fly to ${esc(s.name)} (${esc(s.short)})">
        <circle class="hit" r="8"/><circle class="dot" r="4"/><title>${esc(s.short)}: ${esc(s.name)}</title>
      </g>`; }).join('')}
    <g class="map-bird"><circle r="3.2"/></g>`;
  const nodes = [...svg.querySelectorAll('.map-node')];
  const birdDot = svg.querySelector('.map-bird');
  nodes.forEach(g => {
    const go = () => onFly(+g.dataset.i);
    g.addEventListener('click', go);
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });

  // ---- buttons ----
  $('#btn-prev').addEventListener('click', onPrev);
  $('#btn-next').addEventListener('click', onNext);
  $('#foot-prev').addEventListener('click', onPrev);
  $('#foot-next').addEventListener('click', onNext);
  $('#btn-close').addEventListener('click', onClose);
  const soundBtn = $('#btn-sound'), nightBtn = $('#btn-night');
  soundBtn.addEventListener('click', () => {
    const on = onSound();
    soundBtn.innerHTML = on ? ICON.soundOn : ICON.soundOff;
    soundBtn.setAttribute('aria-pressed', String(on));
    soundBtn.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on');
  });
  nightBtn.addEventListener('click', () => {
    const night = onNight();
    nightBtn.innerHTML = night ? ICON.sun : ICON.moon;
    nightBtn.setAttribute('aria-label', night ? 'Switch to day' : 'Switch to night');
  });

  // ---- panel interactions (delegated) ----
  body.addEventListener('click', e => {
    const tab = e.target.closest('[data-skill]');
    if (tab) { selectSkill(+tab.dataset.skill); onSkillPick && onSkillPick(+tab.dataset.skill); return; }
    const head = e.target.closest('.tl-head');
    if (head) { const li = head.parentElement; const open = !li.classList.contains('open'); li.classList.toggle('open', open); head.setAttribute('aria-expanded', String(open)); return; }
    const shot = e.target.closest('[data-img]');
    if (shot) { openLightbox(shot.dataset.img); return; }
    const copy = e.target.closest('[data-copy]');
    if (copy) {
      copyText(copy.dataset.copy).then(done => {
        copy.textContent = done ? 'Copied!' : copy.dataset.copy;
        setTimeout(() => (copy.textContent = 'Copy email address'), 2200);
      });
    }
  });
  const lb = $('#lightbox');
  function openLightbox(src) { lb.querySelector('img').src = src; lb.hidden = false; }
  lb.addEventListener('click', () => { lb.hidden = true; });

  function selectSkill(i) {
    body.querySelectorAll('[data-skill]').forEach(t => { const on = +t.dataset.skill === i; t.classList.toggle('active', on); t.setAttribute('aria-selected', String(on)); });
    body.querySelectorAll('[data-skillpanel]').forEach(p => p.classList.toggle('active', +p.dataset.skillpanel === i));
  }

  let hideTimer;
  function openPanel(i) {
    clearTimeout(hideTimer);
    const s = stops[i], c = CONTENT[s.key];
    panel.dataset.key = s.key;
    $('.panel-kicker').textContent = c.kicker;
    $('#panel-title').textContent = c.title;
    body.innerHTML = R[s.key](c);
    body.scrollTop = 0;
    $('#foot-prev').textContent = '← ' + stops[(i - 1 + n) % n].short;
    $('#foot-next').textContent = stops[(i + 1) % n].short + ' →';
    panel.hidden = false;
    body.scrollTop = 0;
    body.scrollTo({ top: 0, behavior: 'instant' });
    requestAnimationFrame(() => {
      body.scrollTop = 0;
      panel.classList.add('open');
    });
    root.classList.add('panel-open');
    $('#panel-title').focus({ preventScroll: true });
  }
  function closePanel() {
    panel.classList.remove('open');
    root.classList.remove('panel-open');
    hideTimer = setTimeout(() => { panel.hidden = true; }, 450);
  }

  function setStatus({ current: c, target, flying }) {
    current = c;
    const show = flying && target !== undefined ? target : c;
    const s = stops[show];
    $('.stop-count').textContent = flying ? 'Flying to…' : `Ruin ${show + 1} of ${n}`;
    $('.stop-name').textContent = s.name;
    $('.stop-short').textContent = s.short;
    nodes.forEach((g, i) => {
      g.classList.toggle('current', i === c && !flying);
      g.classList.toggle('target', flying && i === target);
      if (i === c && !flying) g.classList.add('visited');
    });
    root.classList.toggle('flying', !!flying);
  }

  function updateMap(pos) {
    const a = Math.atan2(pos.z, pos.x), d = Math.hypot(pos.x, pos.z);
    const k = (R0 / 46) * d;
    birdDot.setAttribute('transform', `translate(${(Math.cos(a) * k).toFixed(1)} ${(Math.sin(a) * k).toFixed(1)})`);
  }

  return {
    openPanel, closePanel, setStatus, updateMap,
    focusSkill: i => selectSkill(i),
    focusExperience(i) {
      const li = body.querySelector(`[data-exp="${i}"]`);
      if (!li) return;
      body.querySelectorAll('.tl-item').forEach(x => { x.classList.toggle('open', x === li); x.querySelector('.tl-head').setAttribute('aria-expanded', String(x === li)); });
      li.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    },
    isPanelTarget: el => panel.contains(el) || lb.contains(el),
    lightboxOpen: () => !lb.hidden,
    closeLightbox: () => { lb.hidden = true; },
    fade(on) { $('#fade').classList.toggle('on', on); },
    hideHint() { $('#hint').classList.add('gone'); },
  };
}

// ---------- loading screen ----------
export function loader() {
  const el = document.getElementById('loader');
  const bar = el.querySelector('.bar span');
  const btn = el.querySelector('#enter');
  const status = el.querySelector('.load-status');
  return {
    progress(p, text) { bar.style.width = `${Math.round(p * 100)}%`; if (text) status.textContent = text; },
    ready() {
      return new Promise(resolve => {
        status.textContent = 'The grove is awake.';
        btn.disabled = false;
        btn.focus();
        btn.addEventListener('click', () => { el.classList.add('gone'); setTimeout(() => el.remove(), 1200); resolve(); }, { once: true });
      });
    },
    fail(msg) { status.textContent = msg; },
  };
}
