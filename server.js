import express from "express";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";

process.on("uncaughtException", (err) => {
  console.error("UNCAUGHT EXCEPTION:", err);
  process.exit(1);
});

process.on("unhandledRejection", (err) => {
  console.error("UNHANDLED REJECTION:", err);
  process.exit(1);
});

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, "public");
const uploadsDir = path.join(publicDir, "uploads");
const dbPath = path.join(__dirname, "aqwise.db");

fs.mkdirSync(publicDir, { recursive: true });
fs.mkdirSync(uploadsDir, { recursive: true });

const PICTURE_URLS = [
  "/uploads/Gemini_Generated_Image_n63xr4n63xr4n63x.jpeg",
  "/uploads/Gemini_Generated_Image_kbzpc8kbzpc8kbzp.jpeg",
  "/uploads/Gemini_Generated_Image_saxap2saxap2saxa.jpeg",
  "/uploads/Gemini_Generated_Image_kfaq7xkfaq7xkfaq.jpeg",
  "/uploads/Gemini_Generated_Image_2g8uy2g8uy2g8uy2.jpeg"
];

const INITIAL_TICKETS = [
  {
    id: "AQ-1048",
    createdSeq: 1048,
    title: "Sensor dashboard fails to load",
    product: "Production",
    areaName: "Monitoring dashboard",
    area: "Monitoring dashboard · Production",
    severity: "Critical",
    status: "In progress",
    ageHours: 2,
    description: "The sensor dashboard stays blank after signing in.",
    steps: "1. Sign in to AQWise.\n2. Open Monitoring -> Sensor dashboard.",
    expected: "Live readings and charts load.",
    actual: "Blank page with a loading spinner.",
    environment: "Chrome 131 · Windows 11 · Production",
    attachmentName: "Gemini_Generated_Image_n63xr4n63xr4n63x.jpeg",
    attachmentUrl: PICTURE_URLS[0],
    attachmentMime: "image/jpeg",
    attachmentDataUrl: "",
    reportedBy: "Maya Chen",
    reporterEmail: "maya@aqwise.com",
    assignedTo: "Alex Morgan",
    resolutionSummary: "",
    howVerified: "",
    releaseVersion: "AQWise web · v2.8.1 · Production",
    fixInstructions: "",
    confirmedByReporter: 0,
    updatedAt: "Today, 09:35",
    activities: [
      { author: "Alex Morgan", time: "09:35", text: "Checking dashboard API response." }
    ],
    timeline: [
      { time: "09:28", title: "Assigned & in progress", detail: "Alex Morgan started work." },
      { time: "09:12", title: "Report submitted", detail: "Maya Chen reported this issue." }
    ]
  },
  {
    id: "AQ-1049",
    createdSeq: 1049,
    title: "Alert email notifications delayed by over 20 minutes",
    product: "Production",
    areaName: "Notifications",
    area: "Notifications · Production",
    severity: "High",
    status: "Open",
    ageHours: 5,
    description: "Threshold breach alerts arrive in staff inboxes 20–30 minutes after the trigger event.",
    steps: "1. Trigger a threshold alert on Staging/Production sensor.\n2. Check inbox delivery timestamp.",
    expected: "Alert email arrives within 1 minute.",
    actual: "Email queue stalls and delivers 25 minutes late.",
    environment: "AQWise Worker · Production",
    attachmentName: "Gemini_Generated_Image_kbzpc8kbzpc8kbzp.jpeg",
    attachmentUrl: PICTURE_URLS[1],
    attachmentMime: "image/jpeg",
    attachmentDataUrl: "",
    reportedBy: "Maya Chen",
    reporterEmail: "maya@aqwise.com",
    assignedTo: null,
    resolutionSummary: "",
    howVerified: "",
    releaseVersion: "AQWise web · v2.8.1 · Production",
    fixInstructions: "",
    confirmedByReporter: 0,
    updatedAt: "Today, 08:40",
    activities: [],
    timeline: [
      { time: "08:40", title: "Report submitted", detail: "Maya Chen reported this issue." }
    ]
  },
  {
    id: "AQ-1050",
    createdSeq: 1050,
    title: "Monthly CSV report exports empty summary column",
    product: "Staging",
    areaName: "Reports",
    area: "Reports · Staging",
    severity: "Medium",
    status: "Open",
    ageHours: 9,
    description: "Exporting the monthly air-quality report leaves the Average AQI column blank.",
    steps: "1. Go to Reports -> Monthly Export.\n2. Select Staging and click Download CSV.",
    expected: "All calculated averages populate in the CSV.",
    actual: "Average AQI cells are blank across all rows.",
    environment: "Edge 131 · Windows 11 · Staging",
    attachmentName: "Gemini_Generated_Image_saxap2saxap2saxa.jpeg",
    attachmentUrl: PICTURE_URLS[2],
    attachmentMime: "image/jpeg",
    attachmentDataUrl: "",
    reportedBy: "Maya Chen",
    reporterEmail: "maya@aqwise.com",
    assignedTo: null,
    resolutionSummary: "",
    howVerified: "",
    releaseVersion: "AQWise web · v2.8.1 · Staging",
    fixInstructions: "",
    confirmedByReporter: 0,
    updatedAt: "Yesterday, 17:15",
    activities: [],
    timeline: [
      { time: "17:15", title: "Report submitted", detail: "Maya Chen reported this issue." }
    ]
  },
  {
    id: "AQ-1051",
    createdSeq: 1051,
    title: "Sidebar filter badge overlaps title on 1366x768 screens",
    product: "Production",
    areaName: "Monitoring dashboard",
    area: "Monitoring dashboard · Production",
    severity: "Low",
    status: "Resolved",
    ageHours: 26,
    description: "On smaller laptop resolutions, the severity pill overlaps the card header.",
    steps: "1. Resize browser window to 1366x768.\n2. Open the main issue queue.",
    expected: "Badge wraps cleanly below or beside the title.",
    actual: "Badge overlaps the last two words of the ticket title.",
    environment: "Chrome 131 · 1366x768 · Production",
    attachmentName: "Gemini_Generated_Image_kfaq7xkfaq7xkfaq.jpeg",
    attachmentUrl: PICTURE_URLS[3],
    attachmentMime: "image/jpeg",
    attachmentDataUrl: "",
    reportedBy: "Maya Chen",
    reporterEmail: "maya@aqwise.com",
    assignedTo: "Alex Morgan",
    resolutionSummary: "Added flex-wrap and min-width: 0 to ticket card header container.",
    howVerified: "Tested at 1366x768 and 1280x720 viewports in Chrome DevTools.",
    releaseVersion: "AQWise web · v2.8.1 · Production",
    fixInstructions: "Hard-refresh the dashboard page (Ctrl + Shift + R).",
    confirmedByReporter: 1,
    updatedAt: "Yesterday, 14:10",
    activities: [
      { author: "Alex Morgan", time: "13:55", text: "Adjusted flex container wrap rules." }
    ],
    timeline: [
      { time: "14:10", title: "Fix confirmed by reporter", detail: "Maya Chen confirmed everything works." },
      { time: "14:02", title: "Resolved by Alex Morgan", detail: "Fix deployed in AQWise web · v2.8.1 · Production." },
      { time: "11:20", title: "Report submitted", detail: "Maya Chen reported this issue." }
    ]
  }
];

const SEED_BY_ID = new Map(INITIAL_TICKETS.map((t) => [t.id, t]));

function slugifyFileName(text, fallback = "issue-attachment") {
  const clean = String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);
  return `${clean || fallback}.jpeg`;
}

function getTicketPictureUrl(id, index = 0) {
  const match = String(id || "").match(/(\d+)$/);
  if (match) {
    const num = parseInt(match[1], 10);
    if (num >= 1048) {
      return PICTURE_URLS[(num - 1048) % PICTURE_URLS.length];
    }
  }
  return PICTURE_URLS[index % PICTURE_URLS.length];
}

function isValidOnlineImageUrl(value) {
  const str = String(value || "").trim();
  return (
    /^https?:\/\//i.test(str) ||
    /^data:image\//i.test(str) ||
    /^\/(uploads|images)\/[a-zA-Z0-9._-]+$/i.test(str)
  );
}

function resolveAttachmentMeta(row, index = 0) {
  const seeded = SEED_BY_ID.get(row.id);
  const rawUrl = String(row.attachment_url || row.attachment_data_url || "").trim();
  const isBlobOrPlaceholder =
    /^blob:/i.test(rawUrl) ||
    /placehold\.co/i.test(rawUrl) ||
    /gemini\.google\.com/i.test(rawUrl);

  let attachmentUrl = rawUrl;
  if (!isValidOnlineImageUrl(attachmentUrl) || isBlobOrPlaceholder || seeded) {
    attachmentUrl = seeded ? seeded.attachmentUrl : getTicketPictureUrl(row.id, index);
  }

  let attachmentName = String(row.attachment_name || "").trim();
  if (
    !attachmentName ||
    attachmentName === "dashboard-error.png" ||
    attachmentName === "issue-attachment.png" ||
    /placeholder/i.test(attachmentName) ||
    seeded
  ) {
    attachmentName = seeded
      ? seeded.attachmentName
      : decodeURIComponent(attachmentUrl.split("/").pop() || "") ||
        `${String(row.id || "issue").toLowerCase()}-${slugifyFileName(row.title)}`;
  }

  return { attachmentName, attachmentUrl };
}

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");

// --- Initialize SQLite Tables ---
db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS areas (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS tickets (
    id TEXT PRIMARY KEY,
    created_seq INTEGER,
    title TEXT NOT NULL,
    product TEXT NOT NULL DEFAULT 'Production',
    area_name TEXT NOT NULL DEFAULT 'Monitoring dashboard',
    area TEXT NOT NULL DEFAULT 'Monitoring dashboard · Production',
    severity TEXT NOT NULL,
    status TEXT NOT NULL,
    age_hours REAL DEFAULT 0.1,
    description TEXT NOT NULL,
    steps TEXT NOT NULL,
    expected TEXT NOT NULL,
    actual TEXT NOT NULL,
    environment TEXT NOT NULL,
    attachment_name TEXT DEFAULT '',
    attachment_url TEXT DEFAULT '',
    attachment_mime TEXT DEFAULT '',
    attachment_data_url TEXT DEFAULT '',
    reported_by TEXT NOT NULL,
    reporter_email TEXT NOT NULL,
    assigned_to TEXT,
    resolution_summary TEXT DEFAULT '',
    how_verified TEXT DEFAULT '',
    release_version TEXT DEFAULT '',
    fix_instructions TEXT DEFAULT '',
    confirmed_by_reporter INTEGER DEFAULT 0,
    updated_at TEXT NOT NULL,
    activities_json TEXT NOT NULL DEFAULT '[]',
    timeline_json TEXT NOT NULL DEFAULT '[]'
  );
`);

// --- Auto-Migrate Existing aqwise.db Columns ---
function ensureTicketColumns() {
  const cols = db.prepare("PRAGMA table_info(tickets)").all().map((c) => c.name);
  const migrations = [
    ["created_seq", "ALTER TABLE tickets ADD COLUMN created_seq INTEGER"],
    ["product", "ALTER TABLE tickets ADD COLUMN product TEXT NOT NULL DEFAULT 'Production'"],
    ["area_name", "ALTER TABLE tickets ADD COLUMN area_name TEXT NOT NULL DEFAULT 'Monitoring dashboard'"],
    ["area", "ALTER TABLE tickets ADD COLUMN area TEXT NOT NULL DEFAULT 'Monitoring dashboard · Production'"],
    ["age_hours", "ALTER TABLE tickets ADD COLUMN age_hours REAL DEFAULT 0.1"],
    ["attachment_name", "ALTER TABLE tickets ADD COLUMN attachment_name TEXT DEFAULT ''"],
    ["attachment_url", "ALTER TABLE tickets ADD COLUMN attachment_url TEXT DEFAULT ''"],
    ["attachment_mime", "ALTER TABLE tickets ADD COLUMN attachment_mime TEXT DEFAULT ''"],
    ["attachment_data_url", "ALTER TABLE tickets ADD COLUMN attachment_data_url TEXT DEFAULT ''"],
    ["assigned_to", "ALTER TABLE tickets ADD COLUMN assigned_to TEXT"],
    ["resolution_summary", "ALTER TABLE tickets ADD COLUMN resolution_summary TEXT DEFAULT ''"],
    ["how_verified", "ALTER TABLE tickets ADD COLUMN how_verified TEXT DEFAULT ''"],
    ["release_version", "ALTER TABLE tickets ADD COLUMN release_version TEXT DEFAULT ''"],
    ["fix_instructions", "ALTER TABLE tickets ADD COLUMN fix_instructions TEXT DEFAULT ''"],
    ["confirmed_by_reporter", "ALTER TABLE tickets ADD COLUMN confirmed_by_reporter INTEGER DEFAULT 0"],
    ["activities_json", "ALTER TABLE tickets ADD COLUMN activities_json TEXT NOT NULL DEFAULT '[]'"],
    ["timeline_json", "ALTER TABLE tickets ADD COLUMN timeline_json TEXT NOT NULL DEFAULT '[]'"]
  ];

  for (const [colName, sql] of migrations) {
    if (!cols.includes(colName)) {
      db.exec(sql);
    }
  }
}

ensureTicketColumns();

function hasCreatedSeqColumn() {
  return db.prepare("PRAGMA table_info(tickets)").all().some((c) => c.name === "created_seq");
}

function getNextCreatedSeq() {
  if (!hasCreatedSeqColumn()) return null;
  const row = db
    .prepare("SELECT COALESCE(MAX(created_seq), 1051) + 1 AS nextSeq FROM tickets")
    .get();
  return Number(row?.nextSeq) || 1052;
}

if (db.prepare("SELECT COUNT(*) AS cnt FROM products").get().cnt === 0) {
  const insProd = db.prepare("INSERT INTO products (id, name) VALUES (?, ?)");
  insProd.run("prod-1", "Production");
  insProd.run("prod-2", "Staging");
}

if (db.prepare("SELECT COUNT(*) AS cnt FROM areas").get().cnt === 0) {
  const insArea = db.prepare("INSERT INTO areas (id, name) VALUES (?, ?)");
  insArea.run("area-1", "Monitoring dashboard");
  insArea.run("area-2", "Notifications");
  insArea.run("area-3", "Reports");
}

function insertTicketRow(ticket) {
  if (hasCreatedSeqColumn()) {
    db.prepare(`
      INSERT OR IGNORE INTO tickets (
        id, created_seq, title, product, area_name, area, severity, status, age_hours,
        description, steps, expected, actual, environment,
        attachment_name, attachment_url, attachment_mime, attachment_data_url,
        reported_by, reporter_email, assigned_to, resolution_summary, how_verified,
        release_version, fix_instructions, confirmed_by_reporter, updated_at,
        activities_json, timeline_json
      ) VALUES (
        @id, @createdSeq, @title, @product, @areaName, @area, @severity, @status, @ageHours,
        @description, @steps, @expected, @actual, @environment,
        @attachmentName, @attachmentUrl, @attachmentMime, @attachmentDataUrl,
        @reportedBy, @reporterEmail, @assignedTo, @resolutionSummary, @howVerified,
        @releaseVersion, @fixInstructions, @confirmedByReporter, @updatedAt,
        @activitiesJson, @timelineJson
      )
    `).run({
      ...ticket,
      activitiesJson: JSON.stringify(ticket.activities),
      timelineJson: JSON.stringify(ticket.timeline)
    });
  } else {
    db.prepare(`
      INSERT OR IGNORE INTO tickets (
        id, title, product, area_name, area, severity, status, age_hours,
        description, steps, expected, actual, environment,
        attachment_name, attachment_url, attachment_mime, attachment_data_url,
        reported_by, reporter_email, assigned_to, resolution_summary, how_verified,
        release_version, fix_instructions, confirmed_by_reporter, updated_at,
        activities_json, timeline_json
      ) VALUES (
        @id, @title, @product, @areaName, @area, @severity, @status, @ageHours,
        @description, @steps, @expected, @actual, @environment,
        @attachmentName, @attachmentUrl, @attachmentMime, @attachmentDataUrl,
        @reportedBy, @reporterEmail, @assignedTo, @resolutionSummary, @howVerified,
        @releaseVersion, @fixInstructions, @confirmedByReporter, @updatedAt,
        @activitiesJson, @timeline_json
      )
    `).run({
      ...ticket,
      activitiesJson: JSON.stringify(ticket.activities),
      timelineJson: JSON.stringify(ticket.timeline)
    });
  }
}

if (db.prepare("SELECT COUNT(*) AS cnt FROM tickets").get().cnt <= 1) {
  for (const seed of INITIAL_TICKETS) {
    insertTicketRow(seed);
  }
}

// Overwrite seeded / placeholder rows in SQLite with /uploads/*.jpeg
const existingRows = db
  .prepare("SELECT id, title, attachment_name, attachment_url, attachment_data_url FROM tickets")
  .all();
const updateAttachmentStmt = db.prepare(
  "UPDATE tickets SET attachment_name = ?, attachment_url = ? WHERE id = ?"
);
existingRows.forEach((row, idx) => {
  const resolved = resolveAttachmentMeta(row, idx);
  if (resolved.attachmentName !== row.attachment_name || resolved.attachmentUrl !== row.attachment_url) {
    updateAttachmentStmt.run(resolved.attachmentName, resolved.attachmentUrl, row.id);
  }
});

function mapTicketRow(row, index = 0) {
  const { attachmentName, attachmentUrl } = resolveAttachmentMeta(row, index);
  return {
    id: row.id,
    createdSeq: row.created_seq ?? null,
    title: row.title,
    product: row.product || "Production",
    areaName: row.area_name || "Monitoring dashboard",
    area: row.area || `${row.area_name || "Monitoring dashboard"} · ${row.product || "Production"}`,
    severity: row.severity,
    status: row.status,
    ageHours: row.age_hours ?? 0.1,
    description: row.description,
    steps: row.steps,
    expected: row.expected,
    actual: row.actual,
    environment: row.environment,
    attachmentName,
    attachmentUrl,
    imageUrl: attachmentUrl,
    attachmentMime: row.attachment_mime || "image/jpeg",
    attachmentDataUrl: row.attachment_data_url || "",
    reportedBy: row.reported_by,
    reporterEmail: row.reporter_email,
    assignedTo: row.assigned_to ?? null,
    resolutionSummary: row.resolution_summary || "",
    howVerified: row.how_verified || "",
    releaseVersion: row.release_version || "AQWise web · v2.8.1 · Production",
    fixInstructions: row.fix_instructions || "",
    confirmedByReporter: Boolean(row.confirmed_by_reporter),
    updatedAt: row.updated_at,
    activities: JSON.parse(row.activities_json || "[]"),
    timeline: JSON.parse(row.timeline_json || "[]")
  };
}

app.use(express.json({ limit: "15mb" }));
app.use(express.static(publicDir));

const users = [
  { id: "usr-1", name: "Maya Chen", email: "maya@aqwise.com", role: "Staff", password: "aqwise123" },
  { id: "usr-2", name: "Alex Morgan", email: "alex@aqwise.com", role: "Developer", password: "aqwise123" }
];
const sessions = new Map();

function nowTime() {
  return new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

function getSessionUser(req) {
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7).trim();
  const userId = sessions.get(token);
  return users.find((u) => u.id === userId) || null;
}

function saveUploadedFile(fileData, explicitUrl = "", ticketMeta = {}) {
  const fallbackUrl = getTicketPictureUrl(ticketMeta.id || "AQ-1048", ticketMeta.index || 0);
  const fallbackName =
    decodeURIComponent(fallbackUrl.split("/").pop() || "") ||
    `${String(ticketMeta.id || "issue").toLowerCase()}-${slugifyFileName(ticketMeta.title)}`;

  const cleanExplicitUrl = String(explicitUrl || "").trim();
  if (
    cleanExplicitUrl &&
    !/^blob:/i.test(cleanExplicitUrl) &&
    !/placehold\.co/i.test(cleanExplicitUrl) &&
    !/gemini\.google\.com/i.test(cleanExplicitUrl) &&
    isValidOnlineImageUrl(cleanExplicitUrl)
  ) {
    return {
      attachmentName: fileData?.fileName ? String(fileData.fileName).trim() : fallbackName,
      attachmentUrl: cleanExplicitUrl,
      attachmentMime: cleanExplicitUrl.startsWith("data:")
        ? cleanExplicitUrl.slice(5, cleanExplicitUrl.indexOf(";"))
        : "image/jpeg",
      attachmentDataUrl: cleanExplicitUrl.startsWith("data:image/") ? cleanExplicitUrl : ""
    };
  }

  if (!fileData || !fileData.dataUrl || !fileData.fileName) {
    return {
      attachmentName: fallbackName,
      attachmentUrl: fallbackUrl,
      attachmentMime: "image/jpeg",
      attachmentDataUrl: ""
    };
  }

  const rawDataUrl = String(fileData.dataUrl);
  const match = rawDataUrl.match(/^data:([^;]+);base64,(.+)$/);
  const safeBase = path
    .basename(String(fileData.fileName))
    .replace(/[^a-zA-Z0-9._-]/g, "_");

  if (!match) {
    return {
      attachmentName: safeBase,
      attachmentUrl: fallbackUrl,
      attachmentMime: "image/jpeg",
      attachmentDataUrl: ""
    };
  }

  const mime = match[1].trim();
  const buffer = Buffer.from(match[2], "base64");
  const storedName = `${Date.now()}-${crypto.randomUUID().slice(0, 6)}-${safeBase}`;
  fs.writeFileSync(path.join(uploadsDir, storedName), buffer);

  const sizeKb = Math.max(1, Math.round(buffer.length / 1024));
  return {
    attachmentName: `${safeBase} (${sizeKb} KB)`,
    attachmentUrl: `/uploads/${storedName}`,
    attachmentMime: mime,
    attachmentDataUrl: ""
  };
}

// --- Auth ---
app.post("/api/auth/login", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const found = users.find((u) => u.email.toLowerCase() === email && u.password === password);
  if (!found) return res.status(401).json({ error: "Invalid email or password." });

  const token = crypto.randomUUID();
  sessions.set(token, found.id);
  const { password: _, ...safeUser } = found;
  res.json({ token, user: safeUser });
});

app.post("/api/auth/register", (req, res) => {
  const { name, email, role, password, confirmPassword } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: "Name, email, and password are required." });
  }
  if (confirmPassword !== undefined && password !== confirmPassword) {
    return res.status(400).json({ error: "Passwords do not match." });
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return res.status(409).json({ error: "Account already exists." });
  }
  const newUser = {
    id: `usr-${crypto.randomUUID().slice(0, 6)}`,
    name: String(name).trim(),
    email: normalizedEmail,
    role: role === "Developer" ? "Developer" : "Staff",
    password: String(password)
  };
  users.push(newUser);
  const token = crypto.randomUUID();
  sessions.set(token, newUser.id);
  const { password: _, ...safeUser } = newUser;
  res.status(201).json({ token, user: safeUser });
});

app.post("/api/auth/logout", (req, res) => {
  const auth = req.headers.authorization || "";
  if (auth.startsWith("Bearer ")) sessions.delete(auth.slice(7).trim());
  res.json({ ok: true });
});

// --- Catalog (Products & Areas) ---
app.get("/api/catalog", (req, res) => {
  const products = db.prepare("SELECT id, name FROM products ORDER BY id ASC").all();
  const areas = db.prepare("SELECT id, name FROM areas ORDER BY id ASC").all();
  res.json({ products, areas });
});

app.post("/api/products", (req, res) => {
  const name = String(req.body.name || "").trim();
  if (!name) return res.status(400).json({ error: "Product name is required." });
  const id = `prod-${crypto.randomUUID().slice(0, 6)}`;
  try {
    db.prepare("INSERT INTO products (id, name) VALUES (?, ?)").run(id, name);
  } catch {
    return res.status(409).json({ error: "That product already exists." });
  }
  const products = db.prepare("SELECT id, name FROM products ORDER BY id ASC").all();
  res.status(201).json({ product: { id, name }, products });
});

app.put("/api/products/:id", (req, res) => {
  const name = String(req.body.name || "").trim();
  if (!name) return res.status(400).json({ error: "Product name is required." });
  const info = db.prepare("UPDATE products SET name = ? WHERE id = ?").run(name, req.params.id);
  if (!info.changes) return res.status(404).json({ error: "Product not found." });
  const products = db.prepare("SELECT id, name FROM products ORDER BY id ASC").all();
  res.json({ products });
});

app.delete("/api/products/:id", (req, res) => {
  db.prepare("DELETE FROM products WHERE id = ?").run(req.params.id);
  const products = db.prepare("SELECT id, name FROM products ORDER BY id ASC").all();
  res.json({ ok: true, products });
});

app.get("/api/areas", (req, res) => {
  const areas = db.prepare("SELECT id, name FROM areas ORDER BY id ASC").all();
  res.json({ areas });
});

app.post("/api/areas", (req, res) => {
  const name = String(req.body.name || "").trim();
  if (!name) return res.status(400).json({ error: "Area name is required." });
  const id = `area-${crypto.randomUUID().slice(0, 6)}`;
  try {
    db.prepare("INSERT INTO areas (id, name) VALUES (?, ?)").run(id, name);
  } catch {
    return res.status(409).json({ error: "That area already exists." });
  }
  const areas = db.prepare("SELECT id, name FROM areas ORDER BY id ASC").all();
  res.status(201).json({ area: { id, name }, areas });
});

app.put("/api/areas/:id", (req, res) => {
  const name = String(req.body.name || "").trim();
  if (!name) return res.status(400).json({ error: "Area name is required." });
  const info = db.prepare("UPDATE areas SET name = ? WHERE id = ?").run(name, req.params.id);
  if (!info.changes) return res.status(404).json({ error: "Area not found." });
  const areas = db.prepare("SELECT id, name FROM areas ORDER BY id ASC").all();
  res.json({ areas });
});

app.delete("/api/areas/:id", (req, res) => {
  db.prepare("DELETE FROM areas WHERE id = ?").run(req.params.id);
  const areas = db.prepare("SELECT id, name FROM areas ORDER BY id ASC").all();
  res.json({ ok: true, areas });
});

// --- Tickets ---
const sevRank = { Critical: 1, High: 2, Medium: 3, Low: 4 };

app.get("/api/tickets", (req, res) => {
  const user = getSessionUser(req);
  const { search = "", severity = "", assignee = "", view = "queue" } = req.query;
  const q = String(search).trim().toLowerCase();

  const all = db.prepare("SELECT * FROM tickets").all().map((row, idx) => mapTicketRow(row, idx));
  let list = [...all].sort((a, b) => {
    const rA = sevRank[a.severity] ?? 99;
    const rB = sevRank[b.severity] ?? 99;
    if (rA !== rB) return rA - rB;
    return (b.ageHours ?? 0) - (a.ageHours ?? 0);
  });

  list = list.filter((t) => {
    if (view === "queue" && t.status === "Resolved") return false;
    if (view === "resolved" && t.status !== "Resolved") return false;
    if (severity && t.severity !== severity) return false;
    if (assignee === "unassigned" && t.assignedTo) return false;
    if (assignee && assignee !== "all" && assignee !== "unassigned" && t.assignedTo !== assignee) {
      return false;
    }
    if (q) {
      const hay = `${t.id} ${t.title} ${t.product} ${t.area} ${t.assignedTo || ""} ${t.reportedBy}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const openTickets = all.filter((t) => t.status !== "Resolved");
  const targetName = user ? user.name : "Alex Morgan";

  res.json({
    tickets: list,
    summary: {
      openTickets: openTickets.length,
      criticalActFirst: openTickets.filter((t) => t.severity === "Critical" || t.severity === "High").length,
      assignedToMe: openTickets.filter((t) => t.assignedTo === targetName).length,
      resolvedThisWeek: all.filter((t) => t.status === "Resolved").length
    }
  });
});

app.get("/api/tickets/:id", (req, res) => {
  const row = db.prepare("SELECT * FROM tickets WHERE id = ?").get(req.params.id);
  if (!row) return res.status(404).json({ error: "Ticket not found." });
  res.json({ ticket: mapTicketRow(row, 0) });
});

app.post("/api/tickets", (req, res) => {
  try {
    const user = getSessionUser(req);
    if (!user) return res.status(401).json({ error: "Please log in first to submit a report." });

    const {
      title,
      product,
      area,
      severity,
      description,
      steps,
      expected,
      actual,
      environment,
      attachmentName,
      attachmentUrl,
      attachmentDataUrl,
      attachmentMime: rawMime
    } = req.body;

    if (!title || !product || !area || !severity || !description || !steps) {
      return res.status(400).json({ error: "Please fill in all required (*) fields." });
    }

    const nextSeq = getNextCreatedSeq();
    const fallbackCount = db.prepare("SELECT COUNT(*) AS cnt FROM tickets").get().cnt;
    const seqNumber = nextSeq ?? (1052 + fallbackCount);
    const id = `AQ-${seqNumber}`;

    const fileMeta = saveUploadedFile(
      { fileName: attachmentName, dataUrl: attachmentDataUrl },
      attachmentUrl,
      { id, title, index: fallbackCount }
    );

    const t = nowTime();
    const cleanProduct = String(product).trim();
    const cleanArea = String(area).trim();
    const combinedArea = `${cleanArea} · ${cleanProduct}`;

    const ticket = {
      id,
      createdSeq: seqNumber,
      title: String(title).trim(),
      product: cleanProduct,
      areaName: cleanArea,
      area: combinedArea,
      severity: String(severity).trim(),
      status: "Open",
      ageHours: 0.1,
      description: String(description).trim(),
      steps: String(steps).trim(),
      expected: String(expected || "Live readings and charts load.").trim(),
      actual: String(actual || "Issue occurs during workflow.").trim(),
      environment: String(environment || `Browser · Device · ${cleanProduct}`).trim(),
      attachmentName: fileMeta.attachmentName,
      attachmentUrl: fileMeta.attachmentUrl,
      attachmentMime: rawMime || fileMeta.attachmentMime,
      attachmentDataUrl: fileMeta.attachmentDataUrl,
      reportedBy: user.name,
      reporterEmail: user.email,
      assignedTo: null,
      resolutionSummary: "",
      howVerified: "",
      releaseVersion: `AQWise web · v2.8.1 · ${cleanProduct}`,
      fixInstructions: "",
      confirmedByReporter: 0,
      updatedAt: `Today, ${t}`,
      activities: [],
      timeline: [{ time: t, title: "Report submitted", detail: `${user.name} reported this issue.` }]
    };

    insertTicketRow(ticket);

    const savedRow = db.prepare("SELECT * FROM tickets WHERE id = ?").get(id);
    return res.status(201).json({ ticket: mapTicketRow(savedRow, fallbackCount) });
  } catch (err) {
    console.error("Error creating ticket:", err);
    return res.status(500).json({ error: err.message || "Failed to save ticket." });
  }
});

app.post("/api/tickets/:id/claim", (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Please log in first." });
  if (user.role !== "Developer") return res.status(403).json({ error: "Developer role required." });

  const row = db.prepare("SELECT * FROM tickets WHERE id = ?").get(req.params.id);
  if (!row) return res.status(404).json({ error: "Ticket not found." });
  const ticket = mapTicketRow(row, 0);

  const t = nowTime();
  ticket.assignedTo = user.name;
  ticket.status = "In progress";
  ticket.updatedAt = `Today, ${t}`;
  ticket.activities.push({ author: "System", time: t, text: `${user.name} claimed this ticket and started work.` });
  ticket.timeline.unshift({ time: t, title: "Assigned & in progress", detail: `${user.name} started work.` });

  db.prepare(`
    UPDATE tickets
    SET assigned_to = ?, status = ?, updated_at = ?, activities_json = ?, timeline_json = ?
    WHERE id = ?
  `).run(ticket.assignedTo, ticket.status, ticket.updatedAt, JSON.stringify(ticket.activities), JSON.stringify(ticket.timeline), ticket.id);

  res.json({ ticket });
});

app.post("/api/tickets/:id/updates", (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Please log in first." });

  const row = db.prepare("SELECT * FROM tickets WHERE id = ?").get(req.params.id);
  if (!row) return res.status(404).json({ error: "Ticket not found." });
  const ticket = mapTicketRow(row, 0);

  const message = String(req.body.message || "").trim();
  if (!message) return res.status(400).json({ error: "Please enter an update message." });

  const t = nowTime();
  if (!ticket.assignedTo && user.role === "Developer") ticket.assignedTo = user.name;
  ticket.updatedAt = `Today, ${t}`;
  ticket.activities.push({ author: user.name, time: t, text: message });
  ticket.timeline.unshift({ time: t, title: "Investigation update", detail: message });

  db.prepare(`
    UPDATE tickets
    SET assigned_to = ?, updated_at = ?, activities_json = ?, timeline_json = ?
    WHERE id = ?
  `).run(ticket.assignedTo, ticket.updatedAt, JSON.stringify(ticket.activities), JSON.stringify(ticket.timeline), ticket.id);

  res.json({ ticket });
});

app.post("/api/tickets/:id/resolve", (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Please log in first." });
  if (user.role !== "Developer") return res.status(403).json({ error: "Developer role required." });

  const row = db.prepare("SELECT * FROM tickets WHERE id = ?").get(req.params.id);
  if (!row) return res.status(404).json({ error: "Ticket not found." });
  const ticket = mapTicketRow(row, 0);

  const { resolutionSummary, howVerified, releaseVersion, fixInstructions } = req.body;
  if (!resolutionSummary || !howVerified || !fixInstructions) {
    return res.status(400).json({ error: "Resolution summary, verification steps, and fix instructions are required." });
  }

  const t = nowTime();
  ticket.assignedTo = user.name;
  ticket.status = "Resolved";
  ticket.resolutionSummary = String(resolutionSummary).trim();
  ticket.howVerified = String(howVerified).trim();
  ticket.releaseVersion = String(releaseVersion || ticket.releaseVersion || "AQWise web · v2.8.1 · Production").trim();
  ticket.fixInstructions = String(fixInstructions).trim();
  ticket.updatedAt = `Today, ${t}`;
  ticket.activities.push({ author: user.name, time: t, text: `Marked ticket as Resolved: ${ticket.resolutionSummary}` });
  ticket.timeline.unshift({
    time: t,
    title: `Resolved by ${user.name}`,
    detail: `Fix deployed in ${ticket.releaseVersion}.`
  });

  db.prepare(`
    UPDATE tickets
    SET assigned_to = ?, status = ?, resolution_summary = ?, how_verified = ?,
        release_version = ?, fix_instructions = ?, updated_at = ?, activities_json = ?, timeline_json = ?
    WHERE id = ?
  `).run(
    ticket.assignedTo,
    ticket.status,
    ticket.resolutionSummary,
    ticket.howVerified,
    ticket.releaseVersion,
    ticket.fixInstructions,
    ticket.updatedAt,
    JSON.stringify(ticket.activities),
    JSON.stringify(ticket.timeline),
    ticket.id
  );

  res.json({ ticket });
});

app.post("/api/tickets/:id/confirm", (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Please log in first." });

  const row = db.prepare("SELECT * FROM tickets WHERE id = ?").get(req.params.id);
  if (!row) return res.status(404).json({ error: "Ticket not found." });
  const ticket = mapTicketRow(row, 0);

  const t = nowTime();
  ticket.confirmedByReporter = 1;
  ticket.updatedAt = `Today, ${t}`;
  ticket.activities.push({ author: user.name, time: t, text: "Confirmed the fix works." });
  ticket.timeline.unshift({ time: t, title: "Fix confirmed by reporter", detail: `${user.name} confirmed everything works.` });

  db.prepare(`
    UPDATE tickets
    SET confirmed_by_reporter = 1, updated_at = ?, activities_json = ?, timeline_json = ?
    WHERE id = ?
  `).run(ticket.updatedAt, JSON.stringify(ticket.activities), JSON.stringify(ticket.timeline), ticket.id);

  res.json({ ticket });
});

app.delete("/api/tickets/:id", (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Please log in first." });
  if (user.role !== "Developer") return res.status(403).json({ error: "Developer role required." });

  const info = db.prepare("DELETE FROM tickets WHERE id = ?").run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: "Ticket not found." });
  res.json({ ok: true });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`AQWise Issue Desk (SQLite) running at http://localhost:${PORT}`);
});