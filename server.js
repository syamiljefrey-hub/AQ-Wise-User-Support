import express from "express";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const app = express();
const PORT = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// --- Demo In-Memory Store ---
const users = [
  {
    id: "usr-1",
    name: "Alex Morgan",
    email: "alex@aqwise.com",
    passwordHash: hashPassword("aqwise123")
  }
];

const sessions = new Map();

let reportSeq = 8;
const reports = [
  {
    id: "RPT-001",
    title: "Dashboard chart stays blank on initial load",
    area: "Dashboard",
    priority: "High",
    status: "Open",
    description: "Air quality chart does not render until the page is manually refreshed.",
    steps: "1. Log in\n2. Open Dashboard\n3. Observe chart container",
    reportedBy: "Alex Morgan",
    updatedAt: "Nov 28, 2026"
  },
  {
    id: "RPT-002",
    title: "CSV export missing filter date range",
    area: "Reports",
    priority: "Medium",
    status: "In progress",
    description: "Exported CSV includes all rows instead of the filtered view.",
    steps: "1. Filter by Open\n2. Click Export CSV\n3. Open downloaded file",
    reportedBy: "Alex Morgan",
    updatedAt: "Nov 29, 2026"
  },
  {
    id: "RPT-003",
    title: "Sensor status not refreshing automatically",
    area: "Sensors",
    priority: "High",
    status: "In progress",
    description: "Live sensor status remains stale after threshold recovery.",
    steps: "1. View sensor monitor\n2. Restore sensor connection\n3. Wait 60 seconds",
    reportedBy: "Alex Morgan",
    updatedAt: "Nov 29, 2026"
  },
  {
    id: "RPT-004",
    title: "Alert email delay on high reading",
    area: "Notifications",
    priority: "Low",
    status: "Open",
    description: "Notification arrives several minutes after alert trigger.",
    steps: "1. Trigger test alert\n2. Check inbox",
    reportedBy: "Alex Morgan",
    updatedAt: "Nov 30, 2026"
  },
  {
    id: "RPT-005",
    title: "Table sort resets after search",
    area: "Dashboard",
    priority: "Medium",
    status: "Resolved",
    description: "Typing in search clears active column sort.",
    steps: "1. Sort table\n2. Type in search box",
    reportedBy: "Alex Morgan",
    updatedAt: "Nov 25, 2026"
  }
];

function hashPassword(pw) {
  return crypto.createHash("sha256").update(pw).digest("hex");
}

function getToken(req) {
  const auth = req.headers.authorization || "";
  if (auth.startsWith("Bearer ")) return auth.slice(7).trim();
  return null;
}

function getUser(req) {
  const token = getToken(req);
  return token ? sessions.get(token) || null : null;
}

function formatDate(d = new Date()) {
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric"
  });
}

// --- Page Routes ---
app.get("/", (req, res) => res.redirect("/login"));
app.get("/login", (req, res) => res.sendFile(path.join(__dirname, "public", "login.html")));
app.get("/register", (req, res) => res.sendFile(path.join(__dirname, "public", "register.html")));
app.get("/report", (req, res) => res.sendFile(path.join(__dirname, "public", "report.html")));
app.get("/reports", (req, res) => res.sendFile(path.join(__dirname, "public", "reports.html")));

// --- Auth API ---
app.post("/api/auth/register", (req, res) => {
  const { name, email, password, confirmPassword } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: "Full name, work email, and password are required." });
  }
  if (confirmPassword !== undefined && password !== confirmPassword) {
    return res.status(400).json({ error: "Passwords do not match." });
  }
  if (String(password).length < 8) {
    return res.status(400).json({ error: "Use at least 8 characters for your password." });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  if (users.some((u) => u.email === normalizedEmail)) {
    return res.status(409).json({ error: "An account with this email already exists." });
  }

  const user = {
    id: `usr-${users.length + 1}`,
    name: String(name).trim(),
    email: normalizedEmail,
    passwordHash: hashPassword(String(password))
  };
  users.push(user);

  const token = crypto.randomUUID();
  const sessionUser = { id: user.id, name: user.name, email: user.email };
  sessions.set(token, sessionUser);

  res.status(201).json({ token, user: sessionUser });
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email address and password are required." });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = users.find(
    (u) => u.email === normalizedEmail && u.passwordHash === hashPassword(String(password))
  );

  if (!user) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  const token = crypto.randomUUID();
  const sessionUser = { id: user.id, name: user.name, email: user.email };
  sessions.set(token, sessionUser);

  res.json({ token, user: sessionUser });
});

app.post("/api/auth/logout", (req, res) => {
  const token = getToken(req);
  if (token) sessions.delete(token);
  res.json({ ok: true });
});

// --- Reports API ---
function filterReports(query = {}) {
  const { search = "", status = "", priority = "" } = query;
  const q = String(search).trim().toLowerCase();

  return reports.filter((r) => {
    const matchesSearch =
      !q ||
      r.id.toLowerCase().includes(q) ||
      r.title.toLowerCase().includes(q) ||
      r.area.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q);
    const matchesStatus = !status || r.status === status;
    const matchesPriority = !priority || r.priority === priority;
    return matchesSearch && matchesStatus && matchesPriority;
  });
}

app.get("/api/reports", (req, res) => {
  const filtered = filterReports(req.query);
  const summary = {
    total: reports.length,
    open: reports.filter((r) => r.status === "Open").length,
    inProgress: reports.filter((r) => r.status === "In progress").length,
    resolved: reports.filter((r) => r.status === "Resolved").length
  };
  res.json({ reports: filtered, summary });
});

app.get("/api/reports/export.csv", (req, res) => {
  const rows = filterReports(req.query);
  const headers = ["ID", "Issue Title", "Product Area", "Priority", "Status", "Updated", "Description"];
  const escapeCsv = (val) => `"${String(val ?? "").replaceAll('"', '""')}"`;

  const csvLines = [
    headers.map(escapeCsv).join(","),
    ...rows.map((r) =>
      [r.id, r.title, r.area, r.priority, r.status, r.updatedAt, r.description]
        .map(escapeCsv)
        .join(",")
    )
  ];

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="aqwise-reports.csv"');
  res.send(csvLines.join("\n"));
});

app.post("/api/reports", (req, res) => {
  const user = getUser(req);
  if (!user) {
    return res.status(401).json({ error: "Please log in first to submit an issue report." });
  }

  const { title, area, priority, description, steps } = req.body;
  if (!title || !area || !priority || !description || !steps) {
    return res
      .status(400)
      .json({ error: "Please complete all required (*) fields before submitting." });
  }

  const newReport = {
    id: `RPT-${String(reportSeq++).padStart(3, "0")}`,
    title: String(title).trim(),
    area: String(area).trim(),
    priority: String(priority).trim(),
    status: "Open",
    description: String(description).trim(),
    steps: String(steps).trim(),
    reportedBy: user.name,
    updatedAt: formatDate()
  };

  reports.unshift(newReport);
  res.status(201).json({ report: newReport });
});

app.patch("/api/reports/:id/status", (req, res) => {
  const user = getUser(req);
  if (!user) {
    return res.status(401).json({ error: "Please log in to update report status." });
  }

  const item = reports.find((r) => r.id === req.params.id);
  if (!item) {
    return res.status(404).json({ error: "Report not found." });
  }

  const allowed = ["Open", "In progress", "Resolved"];
  if (!allowed.includes(req.body.status)) {
    return res.status(400).json({ error: "Invalid status." });
  }

  item.status = req.body.status;
  item.updatedAt = formatDate();
  res.json({ report: item });
});

app.listen(PORT, () => {
  console.log(`AQWise app running at http://localhost:${PORT}`);
});