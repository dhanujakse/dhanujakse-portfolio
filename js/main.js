/**
 * Portfolio Core JavaScript
 * Handles Theme Toggling, Mobile Menu, Navigation Highlight,
 * Scroll Progress, Scroll Reveal, Role Rotator, and Stat Counters
 */

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initMobileMenu();
  initNavHighlight();
  initScrollProgress();
  initScrollReveal();
  initRoleRotator();
  initStatCounters();
  initButtonRipple();
  initBackToTop();
  initProjectFilter();
});

/**
 * Theme Toggling Management
 */
function initTheme() {
  const themeBtn = document.getElementById('theme-btn');
  if (!themeBtn) return;

  // Load preference (Material 3 design system defaults to dark)
  const savedTheme = localStorage.getItem('portfolio-theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);

  themeBtn.addEventListener('click', function() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';

    document.documentElement.setAttribute('data-theme', nextTheme);
    localStorage.setItem('portfolio-theme', nextTheme);
  });
}

/**
 * Mobile Navigation Menu Toggling
 */
function initMobileMenu() {
  const menuBtn = document.getElementById('menu-btn');
  const navMenu = document.getElementById('nav-menu');
  if (!menuBtn || !navMenu) return;

  menuBtn.addEventListener('click', function() {
    menuBtn.classList.toggle('open');
    navMenu.classList.toggle('open');
  });

  // Close menu when links are clicked (useful for anchors on landing page)
  navMenu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      menuBtn.classList.remove('open');
      navMenu.classList.remove('open');
    });
  });
}

/**
 * Scroll and Highlight Navigation Items
 */
function initNavHighlight() {
  const header = document.getElementById('header');
  if (!header) return;

  window.addEventListener('scroll', () => {
    // Add border and background on scroll
    header.classList.toggle('scrolled', window.scrollY > 20);

    // Scroll active item checking (only applies to anchors on index.html)
    const sections = document.querySelectorAll('section[id]');
    const navLinks = document.querySelectorAll('.nav-links a[href^="#"]');

    if (sections.length === 0 || navLinks.length === 0) return;

    let currentSectionId = '';
    sections.forEach(sec => {
      const top = sec.offsetTop - 120;
      const height = sec.offsetHeight;
      if (window.scrollY >= top && window.scrollY < top + height) {
        currentSectionId = sec.getAttribute('id');
      }
    });

    navLinks.forEach(link => {
      const href = link.getAttribute('href');
      link.classList.toggle('active', href === `#${currentSectionId}`);
    });
  }, { passive: true });
}

/**
 * Fixed top bar showing how far the page has been scrolled
 */
function initScrollProgress() {
  const bar = document.getElementById('scroll-progress');
  if (!bar) return;

  const update = () => {
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
    bar.style.width = pct + '%';
  };

  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
}

/**
 * Fades/slides .reveal elements in once they enter the viewport,
 * staggering siblings that reveal together.
 */
function initScrollReveal() {
  const items = document.querySelectorAll('.reveal');
  if (items.length === 0) return;

  if (!('IntersectionObserver' in window)) {
    items.forEach(el => el.classList.add('in-view'));
    return;
  }

  const groups = new Map();
  items.forEach(el => {
    const parent = el.parentElement;
    const siblings = groups.get(parent) || [];
    siblings.push(el);
    groups.set(parent, siblings);
  });
  groups.forEach(siblings => {
    siblings.forEach((el, i) => {
      el.style.setProperty('--reveal-delay', Math.min(i * 0.08, 0.4) + 's');
    });
  });

  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.05, rootMargin: '0px 0px -20px 0px' });

  items.forEach(el => observer.observe(el));

  // Safety net: a very fast scroll/drag can pass an element without the
  // observer ever reporting it as intersecting. Never leave content stuck
  // at opacity 0 — reveal anything still hidden shortly after it's scrolled past.
  window.addEventListener('scroll', () => {
    items.forEach(el => {
      if (!el.classList.contains('in-view') && el.getBoundingClientRect().top < window.innerHeight) {
        el.classList.add('in-view');
        observer.unobserve(el);
      }
    });
  }, { passive: true });
}

/**
 * Types out and cycles through a list of role titles in the hero section.
 * Reads roles from a comma-separated data-roles attribute.
 */
function initRoleRotator() {
  const el = document.querySelector('.role-text');
  if (!el) return;

  const roles = (el.getAttribute('data-roles') || '')
    .split('|')
    .map(r => r.trim())
    .filter(Boolean);
  if (roles.length === 0) return;

  const TYPE_SPEED = 55;
  const DELETE_SPEED = 30;
  const HOLD_TIME = 1600;

  let roleIndex = 0;
  let charIndex = 0;
  let deleting = false;

  function tick() {
    const current = roles[roleIndex];

    if (!deleting) {
      charIndex++;
      el.textContent = current.slice(0, charIndex);
      if (charIndex === current.length) {
        deleting = true;
        setTimeout(tick, HOLD_TIME);
        return;
      }
      setTimeout(tick, TYPE_SPEED);
    } else {
      charIndex--;
      el.textContent = current.slice(0, charIndex);
      if (charIndex === 0) {
        deleting = false;
        roleIndex = (roleIndex + 1) % roles.length;
      }
      setTimeout(tick, DELETE_SPEED);
    }
  }

  tick();
}

/**
 * Animates numeric stat values counting up when scrolled into view.
 * Reads target values from data-count on elements with class .stat-number.
 */
function initStatCounters() {
  const counters = document.querySelectorAll('.stat-number[data-count]');
  if (counters.length === 0) return;

  const animate = (el) => {
    const target = parseFloat(el.getAttribute('data-count'));
    const suffix = el.getAttribute('data-suffix') || '';
    const duration = 1200;
    const start = performance.now();

    function frame(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = target % 1 !== 0
        ? (target * eased).toFixed(2)
        : Math.round(target * eased);
      el.textContent = value + suffix;
      if (progress < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  };

  if (!('IntersectionObserver' in window)) {
    counters.forEach(animate);
    return;
  }

  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        animate(entry.target);
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  counters.forEach(el => observer.observe(el));
}

/**
 * Material 3-style ripple: on click, spawns an expanding circle
 * from the click point inside any .btn element.
 */
function initButtonRipple() {
  document.querySelectorAll('.btn').forEach(btn => {
    btn.addEventListener('click', function(e) {
      const rect = btn.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 2;
      const ripple = document.createElement('span');
      ripple.className = 'btn-ripple';
      ripple.style.width = ripple.style.height = size + 'px';
      ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
      ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
      btn.appendChild(ripple);
      ripple.addEventListener('animationend', () => ripple.remove());
    });
  });
}

/**
 * Floating Action Button that scrolls to top, shown after scrolling
 * past one viewport height. Injected on every page — no HTML needed.
 */
function initBackToTop() {
  const btn = document.createElement('button');
  btn.className = 'back-to-top';
  btn.setAttribute('aria-label', 'Back to top');
  btn.innerHTML = '<svg viewBox="0 0 24 24"><line x1="12" y1="19" x2="12" y2="5"></line><polyline points="5 12 12 5 19 12"></polyline></svg>';
  document.body.appendChild(btn);

  window.addEventListener('scroll', () => {
    btn.classList.toggle('visible', window.scrollY > window.innerHeight * 0.6);
  }, { passive: true });

  btn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

/**
 * Filters .card elements in the Projects section by data-category,
 * driven by .filter-chip buttons with a matching data-filter value.
 */
function initProjectFilter() {
  const chips = document.querySelectorAll('.filter-chip');
  if (chips.length === 0) return;

  const cards = document.querySelectorAll('#projects [data-category]');

  chips.forEach(chip => {
    chip.addEventListener('click', () => {
      chips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');

      const filter = chip.getAttribute('data-filter');
      cards.forEach(card => {
        const match = filter === 'all' || card.getAttribute('data-category') === filter;
        card.classList.toggle('project-card-hidden', !match);
      });
    });
  });
}
