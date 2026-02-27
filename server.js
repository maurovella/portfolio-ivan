require('dotenv').config();
const express = require('express');
const session = require('express-session');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'projects.json');

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.static(path.join(__dirname)));

app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 8 * 60 * 60 * 1000, // 8 hours
  },
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────
function readProjects() {
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  return JSON.parse(raw);
}

function writeProjects(projects) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(projects, null, 2), 'utf8');
}

function requireAuth(req, res, next) {
  if (req.session && req.session.authenticated) return next();
  res.status(401).json({ error: 'Unauthorized' });
}

// ─── Auth endpoints ───────────────────────────────────────────────────────────
app.post('/api/auth/login', (req, res) => {
  const { password } = req.body;
  if (password && password === process.env.ADMIN_PASSWORD) {
    req.session.authenticated = true;
    res.json({ ok: true });
  } else {
    res.status(401).json({ error: 'Invalid password' });
  }
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

app.get('/api/auth/status', (req, res) => {
  res.json({ loggedIn: !!(req.session && req.session.authenticated) });
});

// ─── Projects endpoints ───────────────────────────────────────────────────────

// GET all projects (public)
app.get('/api/projects', (req, res) => {
  const projects = readProjects();
  projects.sort((a, b) => a.order - b.order);
  res.json(projects);
});

// PUT reorder — MUST be before /:id
app.put('/api/projects/reorder', requireAuth, (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids)) return res.status(400).json({ error: 'ids must be an array' });

  const projects = readProjects();
  ids.forEach((id, index) => {
    const p = projects.find(p => p.id === id);
    if (p) p.order = index;
  });
  writeProjects(projects);
  res.json({ ok: true });
});

// GET one project (public)
app.get('/api/projects/:id', (req, res) => {
  const projects = readProjects();
  const project = projects.find(p => p.id === req.params.id);
  if (!project) return res.status(404).json({ error: 'Not found' });
  res.json(project);
});

// POST create project
app.post('/api/projects', requireAuth, (req, res) => {
  const projects = readProjects();
  const body = req.body;

  if (!body.id || typeof body.id !== 'string') {
    return res.status(400).json({ error: 'id is required' });
  }
  if (projects.find(p => p.id === body.id)) {
    return res.status(409).json({ error: 'Project with this id already exists' });
  }

  const maxOrder = projects.reduce((max, p) => Math.max(max, p.order), -1);
  const project = {
    id: body.id,
    order: maxOrder + 1,
    title: body.title || '',
    categoryLabel: body.categoryLabel || 'Music Video',
    category: body.category || 'music-videos',
    director: body.director || '',
    producer: body.producer || '',
    dop: body.dop || '',
    year: body.year || '',
    vimeoId: body.vimeoId || '',
    stills: Array.isArray(body.stills) ? body.stills : [],
  };

  projects.push(project);
  writeProjects(projects);
  res.status(201).json(project);
});

// PUT update project
app.put('/api/projects/:id', requireAuth, (req, res) => {
  const projects = readProjects();
  const index = projects.findIndex(p => p.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Not found' });

  const body = req.body;
  const project = projects[index];

  // Update allowed fields (id and order not changeable here)
  ['title', 'categoryLabel', 'category', 'director', 'producer', 'dop', 'year', 'vimeoId'].forEach(field => {
    if (body[field] !== undefined) project[field] = body[field];
  });
  if (Array.isArray(body.stills)) project.stills = body.stills;

  projects[index] = project;
  writeProjects(projects);
  res.json(project);
});

// DELETE project
app.delete('/api/projects/:id', requireAuth, (req, res) => {
  const projects = readProjects();
  const index = projects.findIndex(p => p.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Not found' });

  projects.splice(index, 1);
  writeProjects(projects);
  res.json({ ok: true });
});

// ─── Serve admin SPA ──────────────────────────────────────────────────────────
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin', 'index.html'));
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
