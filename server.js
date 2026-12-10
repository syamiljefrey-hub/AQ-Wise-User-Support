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

const DEFAULT_ONLINE_IMAGE_URL =
  "https://placehold.co/960x540/0f172a/e2e8f0.png?text=AQWise+Issue+Attachment";

const SEED_ONLINE_IMAGE_URL =
  "https://placehold.co/960x540/1e293b/38bdf8.png?text=AQ-1048%3A+Sensor+Dashboard+Error";

function isValidOnlineImageUrl(value) {
  const str = String(value || "").trim();
  return /^https?:\/\//i.test(str) || /^data:image\//i.test(str);
}

function resolveAttachmentUrl(candidateUrl, fallbackUrl = DEFAULT_ONLINE_IMAGE_URL) {
  if (isValidOnlineImageUrl(candidateUrl)) {
    return String(candidateUrl).trim();
  }
  return fallbackUrl;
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

// Repair legacy local/broken attachment URLs in existing rows so attachments open cleanly
db.prepare(`
  UPDATE tickets
  SET attachment_url = ?
  WHERE attachment_url IS NULL
     OR TRIM(attachment_url) = ''
     OR (
       LOWER(TRIM(attachment_url)) NOT LIKE 'http://%'
       AND LOWER(TRIM(attachment_url)) NOT LIKE 'https://%'
       AND LOWER(TRIM(attachment_url)) NOT LIKE 'data:image/%'
     )
`).run(DEFAULT_ONLINE_IMAGE_URL);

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

// Seed default products & areas if empty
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

function mapTicketRow(row) {
  const resolvedUrl = resolveAttachmentUrl(row.attachment_url || row.attachment_data_url);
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
    attachmentName: row.attachment_name || "dashboard-error.png",
    attachmentUrl: resolvedUrl,
    imageUrl: resolvedUrl,
    attachmentMime: row.attachment_mime || "image/png",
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

// Seed initial ticket if empty
if (db.prepare("SELECT COUNT(*) AS cnt FROM tickets").get().cnt === 0) {
  const seedTicket = {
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
    attachmentName: "dashboard-error.png (284 KB)",
    attachmentUrl: SEED_ONLINE_IMAGE_URL,
    attachmentMime: "image/png",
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
  };

  if (hasCreatedSeqColumn()) {
    db.prepare(`
      INSERT INTO tickets (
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
      ...seedTicket,
      activitiesJson: JSON.stringify(seedTicket.activities),
      timelineJson: JSON.stringify(seedTicket.timeline)
    });
  } else {
    db.prepare(`
      INSERT INTO tickets (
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
        @activitiesJson, @timelineJson
      )
    `).run({
      ...seedTicket,
      activitiesJson: JSON.stringify(seedTicket.activities),
      timelineJson: JSON.stringify(seedTicket.timeline)
    });
  }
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

function saveUploadedFile(fileData, explicitUrl = "") {
  if (isValidOnlineImageUrl(explicitUrl)) {
    const cleanUrl = String(explicitUrl).trim();
    const fallbackName = path.basename(cleanUrl.split("?")[0]) || "issue-attachment.png";
    return {
      attachmentName: fileData?.fileName ? String(fileData.fileName).trim() : fallbackName,
      attachmentUrl: cleanUrl,
      attachmentMime: cleanUrl.startsWith("data:") ? cleanUrl.slice(5, cleanUrl.indexOf(";")) : "image/png",
      attachmentDataUrl: cleanUrl.startsWith("data:image/") ? cleanUrl : ""
    };
  }

  if (!fileData || !fileData.dataUrl || !fileData.fileName) {
    return {
      attachmentName: "issue-attachment.png",
      attachmentUrl: DEFAULT_ONLINE_IMAGE_URL,
      attachmentMime: "image/png",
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
      attachmentUrl: DEFAULT_ONLINE_IMAGE_URL,
      attachmentMime: "image/png",
      attachmentDataUrl: rawDataUrl
    };
  }

  const mime = match[1].trim();
  const buffer = Buffer.from(match[2], "base64");
  const storedName = `${Date.now()}-${crypto.randomUUID().slice(0, 6)}-${safeBase}`;
  fs.writeFileSync(path.join(uploadsDir, storedName), buffer);

  const sizeKb = Math.max(1, Math.round(buffer.length / 1024));
  return {
    attachmentName: `${safeBase} (${sizeKb} KB)`,
    attachmentUrl: isValidOnlineImageUrl(rawDataUrl) ? rawDataUrl : DEFAULT_ONLINE_IMAGE_URL,
    attachmentMime: mime,
    attachmentDataUrl: rawDataUrl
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

  const all = db.prepare("SELECT * FROM tickets").all().map(mapTicketRow);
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
  res.json({ ticket: mapTicketRow(row) });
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

    const fileMeta = saveUploadedFile(
      { fileName: attachmentName, dataUrl: attachmentDataUrl },
      attachmentUrl
    );

    const nextSeq = getNextCreatedSeq();
    const fallbackCount = db.prepare("SELECT COUNT(*) AS cnt FROM tickets").get().cnt;
    const seqNumber = nextSeq ?? (1052 + fallbackCount);
    const id = `AQ-${seqNumber}`;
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

    if (hasCreatedSeqColumn()) {
      db.prepare(`
        INSERT INTO tickets (
          id, created_seq, title, product, area_name, area, severity, status, age_hours,
          description, steps, expected, actual, environment,
          attachment_name, attachment_url, attachment_mime, attachment_data_url,
          reported_by, reporter_email, assigned_to, resolution_summary, how_verified,
          release_version, fix_instructions, confirmed_by_reporter, updated_at,
          activities_json, timeline_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        ticket.id, ticket.createdSeq, ticket.title, ticket.product, ticket.areaName, ticket.area,
        ticket.severity, ticket.status, ticket.ageHours, ticket.description, ticket.steps,
        ticket.expected, ticket.actual, ticket.environment, ticket.attachmentName,
        ticket.attachmentUrl, ticket.attachmentMime, ticket.attachmentDataUrl,
        ticket.reportedBy, ticket.reporterEmail, ticket.assignedTo, ticket.resolutionSummary,
        ticket.howVerified, ticket.releaseVersion, ticket.fixInstructions,
        ticket.confirmedByReporter, ticket.updatedAt,
        JSON.stringify(ticket.activities), JSON.stringify(ticket.timeline)
      );
    } else {
      db.prepare(`
        INSERT INTO tickets (
          id, title, product, area_name, area, severity, status, age_hours,
          description, steps, expected, actual, environment,
          attachment_name, attachment_url, attachment_mime, attachment_data_url,
          reported_by, reporter_email, assigned_to, resolution_summary, how_verified,
          release_version, fix_instructions, confirmed_by_reporter, updated_at,
          activities_json, timeline_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        ticket.id, ticket.title, ticket.product, ticket.areaName, ticket.area,
        ticket.severity, ticket.status, ticket.ageHours, ticket.description, ticket.steps,
        ticket.expected, ticket.actual, ticket.environment, ticket.attachmentName,
        ticket.attachmentUrl, ticket.attachmentMime, ticket.attachmentDataUrl,
        ticket.reportedBy, ticket.reporterEmail, ticket.assignedTo, ticket.resolutionSummary,
        ticket.howVerified, ticket.releaseVersion, ticket.fixInstructions,
        ticket.confirmedByReporter, ticket.updatedAt,
        JSON.stringify(ticket.activities), JSON.stringify(ticket.timeline)
      );
    }

    const savedRow = db.prepare("SELECT * FROM tickets WHERE id = ?").get(id);
    return res.status(201).json({ ticket: mapTicketRow(savedRow) });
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
  const ticket = mapTicketRow(row);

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
  const ticket = mapTicketRow(row);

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
  const ticket = mapTicketRow(row);

  const { resolutionSummary, howVerified, releaseVersion, fixInstructions } = req.body;
  if (!resolutionSummary || !howVerified || !fixInstructions) {
    return res.status(400).json({ error: "Resolution summary, verification, and instructions are required." });
  }

  const t = nowTime();
  const ver = String(releaseVersion || "AQWise web · v2.8.1 · Production").trim();
  ticket.assignedTo = user.name;
  ticket.status = "Resolved";
  ticket.resolutionSummary = String(resolutionSummary).trim();
  ticket.howVerified = String(howVerified).trim();
  ticket.releaseVersion = ver;
  ticket.fixInstructions = String(fixInstructions).trim();
  ticket.confirmedByReporter = false;
  ticket.updatedAt = `Today, ${t}`;
  ticket.timeline.unshift({ time: t, title: `Resolved by ${user.name}`, detail: `Fix deployed in ${ver}.` });

  db.prepare(`
    UPDATE tickets
    SET assigned_to = ?, status = ?, resolution_summary = ?, how_verified = ?,
        release_version = ?, fix_instructions = ?, confirmed_by_reporter = 0,
        updated_at = ?, timeline_json = ?
    WHERE id = ?
  `).run(
    ticket.assignedTo, ticket.status, ticket.resolutionSummary, ticket.howVerified,
    ticket.releaseVersion, ticket.fixInstructions, ticket.updatedAt,
    JSON.stringify(ticket.timeline), ticket.id
  );

  res.json({ ticket });
});

app.post("/api/tickets/:id/feedback", (req, res) => {
  const row = db.prepare("SELECT * FROM tickets WHERE id = ?").get(req.params.id);
  if (!row) return res.status(404).json({ error: "Ticket not found." });
  const ticket = mapTicketRow(row);

  const t = nowTime();
  if (req.body.action === "confirm") {
    ticket.confirmedByReporter = true;
    ticket.updatedAt = `Today, ${t}`;
    ticket.timeline.unshift({ time: t, title: "Fix confirmed by reporter", detail: `${ticket.reportedBy} confirmed everything works.` });
  } else if (req.body.action === "reopen") {
    const reason = String(req.body.reason || "Issue still occurs after fix.").trim();
    ticket.status = "In progress";
    ticket.confirmedByReporter = false;
    ticket.updatedAt = `Today, ${t}`;
    ticket.activities.push({ author: ticket.reportedBy, time: t, text: `Reopened ticket: ${reason}` });
    ticket.timeline.unshift({ time: t, title: "Ticket reopened", detail: reason });
  } else {
    return res.status(400).json({ error: "Invalid feedback action." });
  }

  db.prepare(`
    UPDATE tickets
    SET status = ?, confirmed_by_reporter = ?, updated_at = ?, activities_json = ?, timeline_json = ?
    WHERE id = ?
  `).run(
    ticket.status, ticket.confirmedByReporter ? 1 : 0, ticket.updatedAt,
    JSON.stringify(ticket.activities), JSON.stringify(ticket.timeline), ticket.id
  );

  res.json({ ticket });
});

app.get("/report.html", (req, res) => {
  res.sendFile(path.join(publicDir, "report.html"));
});

app.get("*", (req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`AQWise Issue Desk (SQLite) running at http://localhost:${PORT}`);
});

server.on("error", (err) => {
  console.error("SERVER LISTEN ERROR:", err);
  process.exit(1);
});