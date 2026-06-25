/**
 * Portfolio Core JavaScript
 * Handles Theme Toggling, Mobile Menu, and Navigation Highlight
 */

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initMobileMenu();
  initNavHighlight();
});

/**
 * Theme Toggling Management
 */
function initTheme() {
  const themeBtn = document.getElementById('theme-btn');
  if (!themeBtn) return;

  // Load preference
  const savedTheme = localStorage.getItem('portfolio-theme') || 'light';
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
