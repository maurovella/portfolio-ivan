/* ─────────────────────────────────────────
   Ivan Julia Admin Panel — admin.js
   ───────────────────────────────────────── */

const CATEGORY_LABELS = {
  'music-videos': 'MV',
  'commercials':  'COM',
  'narrative':    'NAR',
};

const CATEGORY_FROM_LABEL = {
  'Music Video': 'music-videos',
  'Commercial':  'commercials',
  'Narrative':   'narrative',
};

// ─── State ─────────────────────────────────────────────────────────────────
let projects = [];
let editingId = null; // null = new project
let sortable = null;

// ─── DOM refs ──────────────────────────────────────────────────────────────
const loginView     = document.getElementById('login-view');
const dashView      = document.getElementById('dashboard-view');
const loginForm     = document.getElementById('login-form');
const loginError    = document.getElementById('login-error');
const passwordInput = document.getElementById('password-input');

const projectList   = document.getElementById('project-list');
const btnNew        = document.getElementById('btn-new');
const btnLogout     = document.getElementById('btn-logout');

const formPlaceholder = document.getElementById('form-placeholder');
const projectForm     = document.getElementById('project-form');
const formTitle       = document.getElementById('form-title');
const formError       = document.getElementById('form-error');
const btnCancel       = document.getElementById('btn-cancel');
const btnDelete       = document.getElementById('btn-delete');

const fId       = document.getElementById('f-id');
const fTitle    = document.getElementById('f-title');
const fCategory = document.getElementById('f-category');
const fDirector = document.getElementById('f-director');
const fProducer = document.getElementById('f-producer');
const fDop      = document.getElementById('f-dop');
const fYear     = document.getElementById('f-year');
const fVimeo    = document.getElementById('f-vimeo');
const fStills   = [
  document.getElementById('f-still-0'),
  document.getElementById('f-still-1'),
  document.getElementById('f-still-2'),
];

// ─── Init ──────────────────────────────────────────────────────────────────
(async function init() {
  const res = await fetch('/api/auth/status');
  const { loggedIn } = await res.json();

  if (loggedIn) {
    showDashboard();
  } else {
    showLogin();
  }
})();

// ─── Auth ──────────────────────────────────────────────────────────────────
function showLogin() {
  loginView.classList.remove('hidden');
  dashView.classList.add('hidden');
}

async function showDashboard() {
  loginView.classList.add('hidden');
  dashView.classList.remove('hidden');
  await loadProjects();
  initSortable();
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.textContent = '';
  const password = passwordInput.value;

  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });

  if (res.ok) {
    passwordInput.value = '';
    showDashboard();
  } else {
    loginError.textContent = 'Contraseña incorrecta.';
  }
});

btnLogout.addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST' });
  showLogin();
});

// ─── Projects ──────────────────────────────────────────────────────────────
async function loadProjects() {
  const res = await fetch('/api/projects');
  projects = await res.json();
  renderList();
}

function renderList() {
  projectList.innerHTML = '';

  projects.forEach(p => {
    const li = document.createElement('li');
    li.className = 'project-item';
    li.dataset.id = p.id;

    const catLabel = CATEGORY_LABELS[p.category] || '?';

    li.innerHTML = `
      <span class="drag-handle" title="Arrastrá para reordenar">⠿</span>
      <span class="item-title">${p.title}</span>
      <span class="item-cat">${catLabel}</span>
    `;

    li.addEventListener('click', (e) => {
      if (e.target.classList.contains('drag-handle')) return;
      openEdit(p.id);
    });

    projectList.appendChild(li);
  });
}

// ─── Drag & drop ───────────────────────────────────────────────────────────
function initSortable() {
  if (sortable) sortable.destroy();

  sortable = Sortable.create(projectList, {
    handle: '.drag-handle',
    animation: 150,
    ghostClass: 'sortable-ghost',
    chosenClass: 'sortable-chosen',
    onEnd: async () => {
      const ids = [...projectList.querySelectorAll('.project-item')].map(li => li.dataset.id);
      await fetch('/api/projects/reorder', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      // Update local order
      const orderMap = {};
      ids.forEach((id, i) => { orderMap[id] = i; });
      projects.forEach(p => { p.order = orderMap[p.id]; });
      projects.sort((a, b) => a.order - b.order);
    },
  });
}

// ─── Form ──────────────────────────────────────────────────────────────────
function openNew() {
  editingId = null;
  formTitle.textContent = 'Nuevo proyecto';
  projectForm.reset();
  fId.removeAttribute('readonly');
  btnDelete.classList.add('hidden');

  setActiveItem(null);
  showForm();
}

function openEdit(id) {
  const p = projects.find(p => p.id === id);
  if (!p) return;

  editingId = id;
  formTitle.textContent = 'Editar proyecto';

  fId.value       = p.id;
  fId.setAttribute('readonly', true);
  fTitle.value    = p.title;
  fCategory.value = p.category || CATEGORY_FROM_LABEL[p.categoryLabel] || 'music-videos';
  fDirector.value = p.director || '';
  fProducer.value = p.producer || '';
  fDop.value      = p.dop     || '';
  fYear.value     = p.year    || '';
  fVimeo.value    = p.vimeoId || '';

  (p.stills || []).forEach((src, i) => {
    if (fStills[i]) fStills[i].value = src;
  });
  // Clear unused still slots
  for (let i = (p.stills || []).length; i < fStills.length; i++) {
    fStills[i].value = '';
  }

  btnDelete.classList.remove('hidden');
  setActiveItem(id);
  showForm();
}

function showForm() {
  formPlaceholder.classList.add('hidden');
  projectForm.classList.remove('hidden');
  formError.textContent = '';
}

function hideForm() {
  formPlaceholder.classList.remove('hidden');
  projectForm.classList.add('hidden');
  setActiveItem(null);
}

function setActiveItem(id) {
  projectList.querySelectorAll('.project-item').forEach(li => {
    li.classList.toggle('active', li.dataset.id === id);
  });
}

btnNew.addEventListener('click', openNew);
btnCancel.addEventListener('click', hideForm);

// ─── Save ──────────────────────────────────────────────────────────────────
projectForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  formError.textContent = '';

  const categoryValue = fCategory.value;
  const categoryLabelMap = {
    'music-videos': 'Music Video',
    'commercials':  'Commercial',
    'narrative':    'Narrative',
  };

  const payload = {
    title:         fTitle.value.trim(),
    category:      categoryValue,
    categoryLabel: categoryLabelMap[categoryValue] || 'Music Video',
    director:      fDirector.value.trim(),
    producer:      fProducer.value.trim(),
    dop:           fDop.value.trim(),
    year:          fYear.value.trim(),
    vimeoId:       fVimeo.value.trim(),
    stills:        fStills.map(s => s.value.trim()).filter(Boolean),
  };

  let res;
  if (editingId) {
    res = await fetch(`/api/projects/${editingId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } else {
    const id = fId.value.trim();
    if (!id) { formError.textContent = 'El slug es obligatorio.'; return; }
    res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...payload }),
    });
  }

  if (res.ok) {
    const updated = await res.json();
    if (editingId) {
      const idx = projects.findIndex(p => p.id === editingId);
      if (idx !== -1) projects[idx] = updated;
    } else {
      projects.push(updated);
    }
    renderList();
    initSortable();
    openEdit(updated.id);
  } else {
    const err = await res.json();
    formError.textContent = err.error || 'Error al guardar.';
  }
});

// ─── Delete ────────────────────────────────────────────────────────────────
btnDelete.addEventListener('click', async () => {
  if (!editingId) return;
  const p = projects.find(p => p.id === editingId);
  const name = p ? p.title : editingId;

  if (!confirm(`¿Borrar "${name}"? Esta acción no se puede deshacer.`)) return;

  const res = await fetch(`/api/projects/${editingId}`, { method: 'DELETE' });
  if (res.ok) {
    projects = projects.filter(p => p.id !== editingId);
    editingId = null;
    renderList();
    initSortable();
    hideForm();
  } else {
    const err = await res.json();
    formError.textContent = err.error || 'Error al borrar.';
  }
});
