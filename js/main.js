/* ─────────────────────────────────────────
   Ivan Julia Portfolio — main.js
   ───────────────────────────────────────── */

document.addEventListener('DOMContentLoaded', () => {

  // ─── Year in footer ───
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // ─── Mobile burger menu ───
  const burger = document.querySelector('.nav-burger');
  const navLinks = document.querySelector('.nav-links');

  if (burger && navLinks) {
    burger.addEventListener('click', () => {
      const isOpen = navLinks.classList.toggle('open');
      burger.setAttribute('aria-expanded', isOpen);
      document.body.style.overflow = isOpen ? 'hidden' : '';
    });

    // Close menu when a link is clicked
    navLinks.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        navLinks.classList.remove('open');
        document.body.style.overflow = '';
      });
    });
  }

  // ─── Projects grid (dynamic) ───
  const grid = document.getElementById('projects-grid');
  if (grid) {
    fetchAndRenderProjects();
  }

});

// ─── Category label → CSS category mapping ───────────────────────────────────
function categoryLabelToSlug(label) {
  const map = {
    'Music Video': 'music-videos',
    'Commercial':  'commercials',
    'Narrative':   'narrative',
  };
  return map[label] || label.toLowerCase().replace(/\s+/g, '-');
}

// ─── Fetch projects from API and render ──────────────────────────────────────
async function fetchAndRenderProjects() {
  const grid = document.getElementById('projects-grid');
  try {
    const res = await fetch('/api/projects');
    if (!res.ok) throw new Error('Error loading projects');
    const projects = await res.json();
    renderProjects(projects);
    initFilters();
  } catch (err) {
    grid.innerHTML = '<p style="padding:40px;color:#888">Error al cargar los proyectos.</p>';
  }
}

// ─── Render all project articles into the grid ────────────────────────────────
function renderProjects(projects) {
  const grid = document.getElementById('projects-grid');
  const detailsMeta = (p) => {
    const parts = [];
    if (p.director) parts.push(`Dir. ${p.director}`);
    if (p.producer) parts.push(`Prod. ${p.producer}`);
    return parts.length ? parts.join(' | ') : 'Dir. | Prod.';
  };

  grid.innerHTML = projects.map(p => {
    const category = p.category || categoryLabelToSlug(p.categoryLabel);
    const stills = p.stills || [];
    const stillsHtml = stills.slice(0, 3).map((src, i) => `
      <div class="still">
        <img src="/${src}" alt="${p.title} — still ${i + 1}" />
      </div>`).join('');

    return `
      <article class="project" data-category="${category}">
        <a href="/projects/project.html?id=${p.id}" class="project-link">
          <div class="project-stills">
            ${stillsHtml}
          </div>
          <div class="project-overlay">
            <span class="project-title">${p.title}</span>
            <span class="project-details">${detailsMeta(p)}</span>
          </div>
        </a>
      </article>`;
  }).join('');
}

// ─── Category filter (runs after render) ─────────────────────────────────────
function initFilters() {
  const navItems = document.querySelectorAll('.nav-item[data-filter]');
  const projects = document.querySelectorAll('.project[data-category]');

  if (!navItems.length || !projects.length) return;

  let activeFilter = 'all';

  const applyFilter = (filter) => {
    activeFilter = filter;
    projects.forEach(project => {
      const match = filter === 'all' || project.dataset.category === filter;
      project.classList.toggle('hidden', !match);
    });
    navItems.forEach(item => {
      item.classList.toggle('active', item.dataset.filter === filter);
    });
  };

  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      applyFilter(item.dataset.filter);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  // Logo click — clear filter
  const logo = document.querySelector('.nav-logo');
  if (logo) {
    logo.addEventListener('click', (e) => {
      e.preventDefault();
      applyFilter('all');
      navItems.forEach(item => item.classList.remove('active'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Set initial filter from URL hash (e.g. #music-videos)
  const hashFilter = window.location.hash.replace('#', '');
  if (hashFilter) applyFilter(hashFilter);
}
