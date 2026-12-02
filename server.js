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

// --- Mock In-Memory Store (No Database Yet) ---
const users = [
  {
    id: "usr-1",
    name: "Maya Chen",
    email: "maya@aqwise.com",
    role: "Staff",
    password: "aqwise123"
  },
  {
    id: "usr-2",
    name: "Alex Morgan",
    email: "alex@aqwise.com",
    role: "Developer",
    password: "aqwise123"
  }
];

const sessions = new Map();

let nextSeq = 1052;

const tickets = [
  {
    id: "AQ-1048",
    title: "Sensor dashboard fails to load",
    area: "Monitoring dashboard · Production",
    severity: "Critical",
    status: "In progress",
    ageHours: 2,
    description:
      "The sensor dashboard stays blank after signing in. Our team cannot view live water-quality readings.",
    steps:
      "1. Sign in to AQWise.\n2. Open Monitoring -> Sensor dashboard.\n3. Select the North treatment site.",
    expected: "Live readings and charts load.",
    actual: "Blank page with a loading spinner.",
    environment: "Chrome 131 · Windows 11 · Production",
    attachmentName: "dashboard-error.png (284 KB)",
    reportedBy: "Maya Chen",
    reporterEmail: "maya@aqwise.com",
    assignedTo: "Alex Morgan",
    resolutionSummary: "",
    howVerified: "",
    releaseVersion: "AQWise web · v2.8.1 · Production",
    fixInstructions: "",
    confirmedByReporter: false,
    updatedAt: "Today, 09:35",
    activities: [
      { author: "System", time: "09:28", text: "You claimed this ticket and started work." },
      {
        author: "Alex Morgan",
        time: "09:35",
        text: "I can reproduce this. I'm checking the dashboard API response."
      }
    ],
    timeline: [
      { time: "09:28", title: "Assigned & in progress", detail: "Alex Morgan started work." },
      { time: "09:12", title: "Report submitted", detail: "You reported this issue." }
    ]
  },
  {
    id: "AQ-1051",
    title: "Alert delivery stops for all sites",
    area: "Notifications · Production",
    severity: "Critical",
    status: "Open",
    ageHours: 1,
    description: "Threshold alerts are not dispatched when site readings exceed safe limits.",
    steps: "1. Open Alert rules\n2. Trigger high-threshold condition\n3. Check alert delivery log",
    expected: "Alert notification fires immediately.",
    actual: "No alert queued or sent.",
    environment: "Chrome 131 · macOS · Production",
    attachmentName: "",
    reportedBy: "Maya Chen",
    reporterEmail: "maya@aqwise.com",
    assignedTo: null,
    resolutionSummary: "",
    howVerified: "",
    releaseVersion: "AQWise web · v2.8.1 · Production",
    fixInstructions: "",
    confirmedByReporter: false,
    updatedAt: "1h ago",
    activities: [],
    timeline: [{ time: "1h ago", title: "Report submitted", detail: "Ticket logged in Priority queue." }]
  },
  {
    id: "AQ-1045",
    title: "CSV export is missing the latest readings",
    area: "Reports · Production",
    severity: "High",
    status: "In progress",
    ageHours: 4,
    description: "Exported CSV file omits readings recorded in the last hour.",
    steps: "1. Open Reports\n2. Select last 24h range\n3. Click Export CSV",
    expected: "CSV includes latest sensor rows.",
    actual: "Stops 1 hour earlier.",
    environment: "Edge 131 · Windows 11 · Production",
    attachmentName: "",
    reportedBy: "Maya Chen",
    reporterEmail: "maya@aqwise.com",
    assignedTo: "Alex Morgan",
    resolutionSummary: "",
    howVerified: "",
    releaseVersion: "AQWise web · v2.8.1 · Production",
    fixInstructions: "",
    confirmedByReporter: false,
    updatedAt: "4h ago",
    activities: [],
    timeline: [
      { time: "4h ago", title: "Assigned & in progress", detail: "Alex Morgan started work." }
    ]
  },
  {
    id: "AQ-1043",
    title: "Site report totals don't match readings",
    area: "Reports · Production",
    severity: "High",
    status: "Open",
    ageHours: 5,
    description: "Summary totals in site reports differ from raw reading averages.",
    steps: "1. Open Site report\n2. Compare summary card with table rows",
    expected: "Totals match underlying readings.",
    actual: "Totals show outdated aggregate.",
    environment: "Chrome 131 · Windows 11 · Production",
    attachmentName: "",
    reportedBy: "Maya Chen",
    reporterEmail: "maya@aqwise.com",
    assignedTo: null,
    resolutionSummary: "",
    howVerified: "",
    releaseVersion: "AQWise web · v2.8.1 · Production",
    fixInstructions: "",
    confirmedByReporter: false,
    updatedAt: "5h ago",
    activities: [],
    timeline: [{ time: "5h ago", title: "Report submitted", detail: "Ticket logged in Priority queue." }]
  },
  {
    id: "AQ-1039",
    title: "Notification preferences are not saved",
    area: "Notifications · Staging",
    severity: "Medium",
    status: "Open",
    ageHours: 24,
    description: "Toggling digest frequency resets after page reload.",
    steps: "1. Open Notification settings\n2. Change frequency\n3. Refresh page",
    expected: "Preference persists.",
    actual: "Reverts to default.",
    environment: "Chrome 131 · Windows 11 · Staging",
    attachmentName: "",
    reportedBy: "Maya Chen",
    reporterEmail: "maya@aqwise.com",
    assignedTo: null,
    resolutionSummary: "",
    howVerified: "",
    releaseVersion: "AQWise web · v2.8.1 · Production",
    fixInstructions: "",
    confirmedByReporter: false,
    updatedAt: "1d ago",
    activities: [],
    timeline: [{ time: "1d ago", title: "Report submitted", detail: "Ticket logged in Priority queue." }]
  },
  {
    id: "AQ-1031",
    title: "Chart labels overlap on smaller screens",
    area: "Monitoring dashboard · Production",
    severity: "Low",
    status: "Resolved",
    ageHours: 48,
    description: "X-axis timestamps overlap on narrow laptop viewports.",
    steps: "1. Resize browser below 1100px\n2. View trend chart",
    expected: "Labels space cleanly without overlap.",
    actual: "Adjacent labels collide.",
    environment: "Chrome 131 · Windows 11 · Production",
    attachmentName: "",
    reportedBy: "Maya Chen",
    reporterEmail: "maya@aqwise.com",
    assignedTo: "Alex Morgan",
    resolutionSummary:
      "Fixed the dashboard loading failure by correcting how the app handles an empty sensor response.",
    howVerified:
      "Reproduced the original issue on the North treatment site. Verified that readings and charts now load in Chrome.",
    releaseVersion: "AQWise web · v2.8.1 · Production",
    fixInstructions:
      "1. Refresh AQWise.\n2. Open Monitoring -> Sensor dashboard.\n3. Select the North treatment site.",
    confirmedByReporter: false,
    updatedAt: "Today, 10:16",
    activities: [],
    timeline: [
      { time: "10:16", title: "Resolved by Alex Morgan", detail: "Fix deployed in v2.8.1." },
      { time: "09:35", title: "Investigation update", detail: "Issue reproduced by the developer." },
      { time: "09:28", title: "Assigned & in progress", detail: "Alex Morgan started work." },
      { time: "09:12", title: "Report submitted", detail: "You reported this issue." }
    ]
  }
];

function nowTime() {
  return new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

function getSessionUser(req) {
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7).trim();
  const userId = sessions.get(token);
  if (!userId) return null;
  return users.find((u) => u.id === userId) || null;
}

const sevRank = { Critical: 1, High: 2, Medium: 3, Low: 4 };

// --- Auth Endpoints ---
app.post("/api/auth/register", (req, res) => {
  const { name, email, role, password, confirmPassword } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: "Full name, work email, and password are required." });
  }
  if (confirmPassword !== undefined && password !== confirmPassword) {
    return res.status(400).json({ error: "Passwords do not match." });
  }
  if (String(password).length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters." });
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return res.status(409).json({ error: "An account with this email already exists." });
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

app.post("/api/auth/login", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const found = users.find((u) => u.email.toLowerCase() === email && u.password === password);
  if (!found) {
    return res.status(401).json({ error: "Invalid email or password." });
  }
  const token = crypto.randomUUID();
  sessions.set(token, found.id);
  const { password: _, ...safeUser } = found;
  res.json({ token, user: safeUser });
});

app.post("/api/auth/logout", (req, res) => {
  const auth = req.headers.authorization || "";
  if (auth.startsWith("Bearer ")) {
    sessions.delete(auth.slice(7).trim());
  }
  res.json({ ok: true });
});

// --- Ticket Endpoints ---
app.get("/api/tickets", (req, res) => {
  const user = getSessionUser(req);
  const { search = "", severity = "", assignee = "", view = "queue" } = req.query;
  const q = String(search).trim().toLowerCase();

  let list = [...tickets].sort((a, b) => {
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
      const hay = `${t.id} ${t.title} ${t.area} ${t.assignedTo || ""} ${t.reportedBy}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const openTickets = tickets.filter((t) => t.status !== "Resolved");
  const targetName = user ? user.name : "Alex Morgan";

  res.json({
    tickets: list,
    summary: {
      openTickets: openTickets.length,
      criticalActFirst: openTickets.filter(
        (t) => t.severity === "Critical" || t.severity === "High"
      ).length,
      assignedToMe: openTickets.filter((t) => t.assignedTo === targetName).length,
      resolvedThisWeek: tickets.filter((t) => t.status === "Resolved").length
    }
  });
});

app.get("/api/tickets/:id", (req, res) => {
  const ticket = tickets.find((t) => t.id === req.params.id);
  if (!ticket) return res.status(404).json({ error: "Ticket not found." });
  res.json({ ticket });
});

app.post("/api/tickets", (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Please log in first to submit a report." });

  const { title, area, severity, description, steps, expected, actual, environment, attachmentName } =
    req.body;
  if (!title || !area || !severity || !description || !steps) {
    return res.status(400).json({ error: "Please fill in all required (*) fields." });
  }

  const id = `AQ-${nextSeq++}`;
  const t = nowTime();
  const created = {
    id,
    title: String(title).trim(),
    area: String(area).trim(),
    severity: String(severity).trim(),
    status: "Open",
    ageHours: 0.1,
    description: String(description).trim(),
    steps: String(steps).trim(),
    expected: String(expected || "Live readings and charts load.").trim(),
    actual: String(actual || "Issue occurs during workflow.").trim(),
    environment: String(environment || "Chrome 131 · Windows 11 · Production").trim(),
    attachmentName: String(attachmentName || "").trim(),
    reportedBy: user.name,
    reporterEmail: user.email,
    assignedTo: null,
    resolutionSummary: "",
    howVerified: "",
    releaseVersion: "AQWise web · v2.8.1 · Production",
    fixInstructions: "",
    confirmedByReporter: false,
    updatedAt: `Today, ${t}`,
    activities: [],
    timeline: [{ time: t, title: "Report submitted", detail: `${user.name} reported this issue.` }]
  };

  tickets.unshift(created);
  res.status(201).json({ ticket: created });
});

app.post("/api/tickets/:id/claim", (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Please log in first." });
  if (user.role !== "Developer") {
    return res.status(403).json({ error: "Only Developer accounts can claim & start tickets." });
  }

  const ticket = tickets.find((t) => t.id === req.params.id);
  if (!ticket) return res.status(404).json({ error: "Ticket not found." });

  const t = nowTime();
  ticket.assignedTo = user.name;
  ticket.status = "In progress";
  ticket.updatedAt = `Today, ${t}`;
  ticket.activities.push({
    author: "System",
    time: t,
    text: `${user.name} claimed this ticket and started work.`
  });
  ticket.timeline.unshift({
    time: t,
    title: "Assigned & in progress",
    detail: `${user.name} started work.`
  });

  res.json({ ticket });
});

app.post("/api/tickets/:id/updates", (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Please log in first." });

  const ticket = tickets.find((t) => t.id === req.params.id);
  if (!ticket) return res.status(404).json({ error: "Ticket not found." });

  const message = String(req.body.message || "").trim();
  if (!message) return res.status(400).json({ error: "Please enter an update message." });

  const t = nowTime();
  if (!ticket.assignedTo && user.role === "Developer") {
    ticket.assignedTo = user.name;
  }
  ticket.updatedAt = `Today, ${t}`;
  ticket.activities.push({ author: user.name, time: t, text: message });
  ticket.timeline.unshift({ time: t, title: "Investigation update", detail: message });

  res.json({ ticket });
});

app.post("/api/tickets/:id/resolve", (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Please log in first." });
  if (user.role !== "Developer") {
    return res.status(403).json({ error: "Only Developer accounts can resolve tickets." });
  }

  const ticket = tickets.find((t) => t.id === req.params.id);
  if (!ticket) return res.status(404).json({ error: "Ticket not found." });

  const { resolutionSummary, howVerified, releaseVersion, fixInstructions } = req.body;
  if (!resolutionSummary || !howVerified || !fixInstructions) {
    return res.status(400).json({
      error: "Resolution summary, verification details, and reporter instructions are required."
    });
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
  ticket.timeline.unshift({
    time: t,
    title: `Resolved by ${user.name}`,
    detail: `Fix deployed in ${ver}.`
  });

  res.json({ ticket });
});

app.post("/api/tickets/:id/feedback", (req, res) => {
  const ticket = tickets.find((t) => t.id === req.params.id);
  if (!ticket) return res.status(404).json({ error: "Ticket not found." });

  const t = nowTime();
  if (req.body.action === "confirm") {
    ticket.confirmedByReporter = true;
    ticket.updatedAt = `Today, ${t}`;
    ticket.timeline.unshift({
      time: t,
      title: "Fix confirmed by reporter",
      detail: `${ticket.reportedBy} confirmed everything works.`
    });
  } else if (req.body.action === "reopen") {
    const reason = String(req.body.reason || "Issue still occurs after fix.").trim();
    ticket.status = "In progress";
    ticket.confirmedByReporter = false;
    ticket.updatedAt = `Today, ${t}`;
    ticket.activities.push({
      author: ticket.reportedBy,
      time: t,
      text: `Reopened ticket: ${reason}`
    });
    ticket.timeline.unshift({ time: t, title: "Ticket reopened", detail: reason });
  } else {
    return res.status(400).json({ error: "Invalid feedback action." });
  }

  res.json({ ticket });
});

// Serve SPA for pushState routes without page reloads
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`AQWise Issue Desk (No-DB Mock Mode) running at http://localhost:${PORT}`);
});