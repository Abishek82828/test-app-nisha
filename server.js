const express = require('express');
const path = require('path');
const fs = require('fs');
const initSqlJs = require('sql.js');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || 'admin123';
const DB_FOLDER = path.join(__dirname, 'data');
const DB_PATH = path.join(DB_FOLDER, 'app.db');

let db;

function saveDatabase() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

async function initDatabase() {
  if (!fs.existsSync(DB_FOLDER)) {
    fs.mkdirSync(DB_FOLDER);
  }

  const SQL = await initSqlJs({
    locateFile: (file) => path.join(__dirname, 'node_modules', 'sql.js', 'dist', file)
  });

  if (fs.existsSync(DB_PATH)) {
    const data = fs.readFileSync(DB_PATH);
    db = new SQL.Database(new Uint8Array(data));
  } else {
    db = new SQL.Database();
    db.run(`
      CREATE TABLE IF NOT EXISTS logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        page TEXT,
        eventType TEXT,
        studentName TEXT,
        email TEXT,
        groupName TEXT,
        total INTEGER,
        maxTotal INTEGER,
        recommendation TEXT,
        details TEXT,
        payload TEXT,
        createdAt TEXT
      );
    `);
    saveDatabase();
  }
}

app.use(express.json({ limit: '1mb' }));
app.use(express.static(__dirname));

app.post('/api/log', (req, res) => {
  const body = req.body || {};
  const insert = db.prepare(`INSERT INTO logs (
      page, eventType, studentName, email, groupName, total,
      maxTotal, recommendation, details, payload, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

  const now = new Date().toISOString();
  insert.run([
    body.page || null,
    body.eventType || null,
    body.studentName || null,
    body.email || null,
    body.group || body.groupName || null,
    body.total != null ? body.total : null,
    body.maxTotal != null ? body.maxTotal : null,
    body.recommendation || null,
    body.details || null,
    JSON.stringify(body.payload || {}),
    now
  ]);
  insert.free();
  saveDatabase();

  res.json({ success: true });
});

app.post('/api/admin/logs', (req, res) => {
  const body = req.body || {};
  if (body.adminKey !== ADMIN_KEY) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  try {
    const logs = queryAll('SELECT * FROM logs ORDER BY id DESC LIMIT 500');
    const summary = queryAll(`SELECT page, eventType, COUNT(*) AS count
      FROM logs GROUP BY page, eventType ORDER BY count DESC`);
    res.json({ success: true, logs, summary });
  } catch (error) {
    console.error('DB query failed:', error);
    res.status(500).json({ success: false, message: 'Failed to load logs.' });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ success: true, status: 'ok' });
});

initDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}).catch((error) => {
  console.error('Database initialization failed:', error);
  process.exit(1);
});
