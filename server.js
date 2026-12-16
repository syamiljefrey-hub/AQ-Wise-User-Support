import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import express from "express";
import { createClient } from "@supabase/supabase-js";

try {
  await import("dotenv/config");
} catch (_) {
  // dotenv is optional if environment variables are injected directly (e.g., Render)
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const STORAGE_BUCKET = process.env.STORAGE_BUCKET || "ticket-attachments";

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error(
    "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment variables."
  );
  process.exit(1);
}

// Service-role client for server-side DB reads/writes, storage uploads, and profile lookup
const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// Auth client for sign-in / sign-up
const supabaseAuthClient = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY || SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: { autoRefreshToken: false, persistSession: false },
  }
);

app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));

const publicDir = path.join(__dirname, "public");
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir));
}

// ---------- Helpers ----------

function formatTimeLabel(date = new Date()) {
  return date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function formatUpdatedLabel(date = new Date()) {
  const hhmm = formatTimeLabel(date);
  return `Today, ${hhmm}`;
}

function parseArrayField(val, fallback = []) {
  if (Array.isArray(val)) return val;
  if (typeof val === "string" && val.trim()) {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }
  return fallback;
}

function sanitizeFilename(name = "attachment.jpeg") {
  const base = path.basename(String(name || "attachment.jpeg")).replace(
    /[^a-zA-Z0-9._-]/g,
    "_"
  );
  return base || "attachment.jpeg";
}

function mimeToExt(mime = "image/jpeg") {
  const lower = String(mime).toLowerCase();
  if (lower.includes("png")) return ".png";
  if (lower.includes("webp")) return ".webp";
  if (lower.includes("gif")) return ".gif";
  return ".jpeg";
}

function getStoragePublicUrl(filename) {
  const clean = sanitizeFilename(filename);
  const { data } = supabaseAdmin.storage
    .from(STORAGE_BUCKET)
    .getPublicUrl(clean);
  return (data && data.publicUrl) || "";
}

function isValidUrl(url) {
  return typeof url === "string" && /^https?:\/\//i.test(url.trim());
}

function normalizeTicketRow(row) {
  if (!row) return null;
  const attachmentName = row.attachment_name || "";
  let attachmentUrl = row.attachment_url || "";

  if (!isValidUrl(attachmentUrl) && attachmentName) {
    attachmentUrl = getStoragePublicUrl(attachmentName);
  }

  return {
    id: row.id,
    createdSeq: row.created_seq ?? null,
    title: row.title,
    product: row.product || "Production",
    areaName: row.area_name || "Monitoring dashboard",
    area:
      row.area ||
      `${row.area_name || "Monitoring dashboard"} · ${row.product || "Production"}`,
    severity: row.severity,
    status: row.status,
    ageHours: Number(row.age_hours ?? 0.1),
    description: row.description || "",
    steps: row.steps || "",
    expected: row.expected || "",
    actual: row.actual || "",
    environment: row.environment || "",
    attachmentName,
    attachmentUrl,
    attachmentMime: row.attachment_mime || "image/jpeg",
    attachmentDataUrl: row.attachment_data_url || "",
    reportedBy: row.reported_by,
    reporterEmail: row.reporter_email,
    assignedTo: row.assigned_to || null,
    resolutionSummary: row.resolution_summary || "",
    howVerified: row.how_verified || "",
    releaseVersion: row.release_version || "AQWise web · v2.8.1 · Production",
    fixInstructions: row.fix_instructions || "",
    confirmedByReporter: Boolean(row.confirmed_by_reporter),
    updatedAt: row.updated_at || formatUpdatedLabel(),
    activities: parseArrayField(row.activities_json, []),
    timeline: parseArrayField(row.timeline_json, []),
  };
}

async function getOrCreateProfile(authUser, fallbackName, fallbackRole) {
  const userId = authUser.id;
  const email = (authUser.email || "").toLowerCase();
  const meta = authUser.user_metadata || {};

  const { data: existing, error: selectErr } = await supabaseAdmin
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (!selectErr && existing) {
    return existing;
  }

  const resolvedName =
    fallbackName ||
    meta.name ||
    meta.full_name ||
    meta.user_name ||
    (email ? email.split("@")[0] : "AQWise User");

  const resolvedRole =
    fallbackRole === "Developer" || meta.role === "Developer"
      ? "Developer"
      : "Staff";

  const { data: inserted, error: insertErr } = await supabaseAdmin
    .from("profiles")
    .upsert(
      {
        id: userId,
        name: resolvedName,
        email,
        role: resolvedRole,
      },
      { onConflict: "id" }
    )
    .select("*")
    .single();

  if (insertErr) {
    return {
      id: userId,
      name: resolvedName,
      email,
      role: resolvedRole,
    };
  }

  return inserted;
}

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";

    if (!token) {
      return res.status(401).json({ error: "Missing authentication token." });
    }

    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data || !data.user) {
      return res.status(401).json({ error: "Invalid or expired session." });
    }

    const profile = await getOrCreateProfile(data.user);
    req.user = {
      id: data.user.id,
      email: profile.email || data.user.email,
      name: profile.name,
      role: profile.role === "Developer" ? "Developer" : "Staff",
      token,
    };
    return next();
  } catch (err) {
    console.error("Auth middleware error:", err);
    return res.status(500).json({ error: "Authentication verification failed." });
  }
}

async function uploadAttachmentToSupabase({
  attachmentDataUrl,
  attachmentUrl,
  attachmentName,
  attachmentMime,
}) {
  if (isValidUrl(attachmentUrl)) {
    const cleanName = sanitizeFilename(
      attachmentName ||
        path.basename(new URL(attachmentUrl).pathname) ||
        "attachment.jpeg"
    );
    return {
      attachmentName: cleanName,
      attachmentUrl: attachmentUrl.trim(),
      attachmentMime: attachmentMime || "image/jpeg",
    };
  }

  if (
    typeof attachmentDataUrl === "string" &&
    attachmentDataUrl.startsWith("data:")
  ) {
    const match = attachmentDataUrl.match(
      /^data:([a-zA-Z0-9.+/-]+);base64,(.+)$/
    );
    if (match) {
      const mime = match[1] || attachmentMime || "image/jpeg";
      const base64Body = match[2];
      const buffer = Buffer.from(base64Body, "base64");
      const ext = mimeToExt(mime);
      const rawBase = sanitizeFilename(
        attachmentName
          ? attachmentName.replace(/\.[^.]+$/, "")
          : `ticket_${Date.now()}`
      );
      const fileName = `${Date.now()}_${rawBase}${ext}`;

      const { error: uploadErr } = await supabaseAdmin.storage
        .from(STORAGE_BUCKET)
        .upload(fileName, buffer, {
          contentType: mime,
          upsert: false,
        });

      if (uploadErr) {
        throw new Error(`Storage upload failed: ${uploadErr.message}`);
      }

      return {
        attachmentName: fileName,
        attachmentUrl: getStoragePublicUrl(fileName),
        attachmentMime: mime,
      };
    }
  }

  const fallbackName = sanitizeFilename(attachmentName || "");
  return {
    attachmentName: fallbackName,
    attachmentUrl: fallbackName ? getStoragePublicUrl(fallbackName) : "",
    attachmentMime: attachmentMime || "image/jpeg",
  };
}

// ---------- Health Check ----------

app.get("/api/health", async (_req, res) => {
  const { error } = await supabaseAdmin.from("products").select("id").limit(1);
  if (error) {
    return res.status(500).json({ ok: false, error: error.message });
  }
  return res.json({ ok: true, backend: "supabase", bucket: STORAGE_BUCKET });
});

// ---------- Auth Routes ----------

app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password, role } = req.body || {};
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPassword = String(password || "");
    const cleanName = String(name || "").trim() || cleanEmail.split("@")[0];
    const cleanRole = role === "Developer" ? "Developer" : "Staff";

    if (!cleanEmail || !cleanPassword) {
      return res
        .status(400)
        .json({ error: "Email and password are required." });
    }

    const { data, error } = await supabaseAuthClient.auth.signUp({
      email: cleanEmail,
      password: cleanPassword,
      options: {
        data: {
          name: cleanName,
          role: cleanRole,
        },
      },
    });

    if (error) {
      return res.status(400).json({ error: error.message });
    }

    let session = data.session;
    if (!session) {
      const signInRes = await supabaseAuthClient.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPassword,
      });
      if (!signInRes.error) {
        session = signInRes.data.session;
      }
    }

    const profile = data.user
      ? await getOrCreateProfile(data.user, cleanName, cleanRole)
      : { name: cleanName, email: cleanEmail, role: cleanRole };

    return res.status(201).json({
      token: session ? session.access_token : null,
      user: {
        id: data.user ? data.user.id : null,
        name: profile.name,
        email: profile.email,
        role: profile.role,
      },
      requiresEmailConfirmation: !session,
    });
  } catch (err) {
    console.error("Register error:", err);
    return res.status(500).json({ error: "Failed to register account." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPassword = String(password || "");

    if (!cleanEmail || !cleanPassword) {
      return res
        .status(400)
        .json({ error: "Email and password are required." });
    }

    const { data, error } = await supabaseAuthClient.auth.signInWithPassword({
      email: cleanEmail,
      password: cleanPassword,
    });

    if (error || !data.user || !data.session) {
      return res
        .status(401)
        .json({ error: (error && error.message) || "Invalid credentials." });
    }

    const profile = await getOrCreateProfile(data.user);

    return res.json({
      token: data.session.access_token,
      user: {
        id: data.user.id,
        name: profile.name,
        email: profile.email,
        role: profile.role,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ error: "Failed to sign in." });
  }
});

app.get("/api/auth/me", requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

app.post("/api/auth/logout", requireAuth, async (req, res) => {
  try {
    await supabaseAdmin.auth.admin.signOut(req.user.token);
  } catch (_) {
    // Client clears local token regardless
  }
  return res.json({ ok: true });
});

// ---------- Catalog Routes (Products & Areas) ----------

app.get("/api/catalog", requireAuth, async (_req, res) => {
  try {
    const [prodRes, areaRes] = await Promise.all([
      supabaseAdmin.from("products").select("*").order("id", { ascending: true }),
      supabaseAdmin.from("areas").select("*").order("id", { ascending: true }),
    ]);

    if (prodRes.error || areaRes.error) {
      return res.status(500).json({
        error:
          (prodRes.error && prodRes.error.message) ||
          (areaRes.error && areaRes.error.message) ||
          "Failed to load catalog.",
      });
    }

    return res.json({
      products: prodRes.data || [],
      areas: areaRes.data || [],
    });
  } catch (err) {
    console.error("Catalog fetch error:", err);
    return res.status(500).json({ error: "Failed to load catalog." });
  }
});

app.post("/api/products", requireAuth, async (req, res) => {
  try {
    const name = String((req.body && req.body.name) || "").trim();
    if (!name) {
      return res.status(400).json({ error: "Product name is required." });
    }

    const id = `prod-${Date.now()}`;
    const { data, error } = await supabaseAdmin
      .from("products")
      .upsert({ id, name }, { onConflict: "name" })
      .select("*")
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.status(201).json({ product: data });
  } catch (err) {
    console.error("Add product error:", err);
    return res.status(500).json({ error: "Failed to add product." });
  }
});

app.patch("/api/products/:id", requireAuth, async (req, res) => {
  try {
    const name = String((req.body && req.body.name) || "").trim();
    if (!name) {
      return res.status(400).json({ error: "Product name is required." });
    }

    const { data, error } = await supabaseAdmin
      .from("products")
      .update({ name })
      .eq("id", req.params.id)
      .select("*")
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.json({ product: data });
  } catch (err) {
    console.error("Update product error:", err);
    return res.status(500).json({ error: "Failed to update product." });
  }
});

app.delete("/api/products/:id", requireAuth, async (req, res) => {
  try {
    const { error } = await supabaseAdmin
      .from("products")
      .delete()
      .eq("id", req.params.id);

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.json({ ok: true });
  } catch (err) {
    console.error("Delete product error:", err);
    return res.status(500).json({ error: "Failed to delete product." });
  }
});

app.post("/api/areas", requireAuth, async (req, res) => {
  try {
    const name = String((req.body && req.body.name) || "").trim();
    if (!name) {
      return res.status(400).json({ error: "Area name is required." });
    }

    const id = `area-${Date.now()}`;
    const { data, error } = await supabaseAdmin
      .from("areas")
      .upsert({ id, name }, { onConflict: "name" })
      .select("*")
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.status(201).json({ area: data });
  } catch (err) {
    console.error("Add area error:", err);
    return res.status(500).json({ error: "Failed to add area." });
  }
});

app.patch("/api/areas/:id", requireAuth, async (req, res) => {
  try {
    const name = String((req.body && req.body.name) || "").trim();
    if (!name) {
      return res.status(400).json({ error: "Area name is required." });
    }

    const { data, error } = await supabaseAdmin
      .from("areas")
      .update({ name })
      .eq("id", req.params.id)
      .select("*")
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.json({ area: data });
  } catch (err) {
    console.error("Update area error:", err);
    return res.status(500).json({ error: "Failed to update area." });
  }
});

app.delete("/api/areas/:id", requireAuth, async (req, res) => {
  try {
    const { error } = await supabaseAdmin
      .from("areas")
      .delete()
      .eq("id", req.params.id);

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.json({ ok: true });
  } catch (err) {
    console.error("Delete area error:", err);
    return res.status(500).json({ error: "Failed to delete area." });
  }
});

// ---------- Tickets Routes ----------

app.get("/api/tickets", requireAuth, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from("tickets")
      .select("*")
      .order("created_seq", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    const allTickets = (data || []).map(normalizeTicketRow);

    const stats = {
      total: allTickets.length,
      openTickets: allTickets.filter((t) => t.status === "Open").length,
      open: allTickets.filter((t) => t.status === "Open").length,
      inProgress: allTickets.filter((t) => t.status === "In progress").length,
      resolved: allTickets.filter((t) => t.status === "Resolved").length,
      critical: allTickets.filter(
        (t) => t.severity === "Critical" && t.status !== "Resolved"
      ).length,
      unassigned: allTickets.filter(
        (t) => !t.assignedTo && t.status !== "Resolved"
      ).length,
      myAssigned: allTickets.filter((t) => t.assignedTo === req.user.name).length,
    };

    let filtered = [...allTickets];
    const view = String(req.query.view || "").toLowerCase();
    const severity = String(
      req.query.severity || req.query.priority || ""
    ).trim();
    const assignee = String(req.query.assignee || "").trim();
    const q = String(req.query.q || req.query.search || "")
      .trim()
      .toLowerCase();

    if (view === "mine") {
      filtered = filtered.filter((t) => t.assignedTo === req.user.name);
    } else if (view === "unassigned") {
      filtered = filtered.filter((t) => !t.assignedTo);
    } else if (view === "resolved") {
      filtered = filtered.filter((t) => t.status === "Resolved");
    }

    if (severity && severity.toLowerCase() !== "all") {
      filtered = filtered.filter(
        (t) => t.severity.toLowerCase() === severity.toLowerCase()
      );
    }

    if (assignee && assignee.toLowerCase() !== "all") {
      if (assignee.toLowerCase() === "unassigned") {
        filtered = filtered.filter((t) => !t.assignedTo);
      } else if (assignee.toLowerCase() === "me") {
        filtered = filtered.filter((t) => t.assignedTo === req.user.name);
      } else {
        filtered = filtered.filter(
          (t) =>
            (t.assignedTo || "").toLowerCase() === assignee.toLowerCase()
        );
      }
    }

    if (q) {
      filtered = filtered.filter(
        (t) =>
          t.id.toLowerCase().includes(q) ||
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.area.toLowerCase().includes(q)
      );
    }

    return res.json({
      tickets: filtered,
      allTickets,
      stats,
    });
  } catch (err) {
    console.error("List tickets error:", err);
    return res.status(500).json({ error: "Failed to fetch tickets." });
  }
});

app.post("/api/tickets", requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const title = String(body.title || "").trim();
    if (!title) {
      return res.status(400).json({ error: "Issue title is required." });
    }

    const { data: seqRows } = await supabaseAdmin
      .from("tickets")
      .select("created_seq")
      .order("created_seq", { ascending: false, nullsFirst: false })
      .limit(1);

    const maxSeq =
      seqRows && seqRows[0] && Number.isFinite(Number(seqRows[0].created_seq))
        ? Number(seqRows[0].created_seq)
        : 1051;
    const nextSeq = maxSeq + 1;
    const ticketId = `AQ-${nextSeq}`;

    const product = String(body.product || "Production").trim();
    const areaName = String(body.areaName || "Monitoring dashboard").trim();
    const area = String(body.area || `${areaName} · ${product}`).trim();
    const severity = String(body.severity || "Medium").trim();
    const status = String(body.status || "Open").trim();
    const nowTime = formatTimeLabel();
    const nowUpdated = formatUpdatedLabel();

    const attachmentMeta = await uploadAttachmentToSupabase({
      attachmentDataUrl: body.attachmentDataUrl,
      attachmentUrl: body.attachmentUrl,
      attachmentName: body.attachmentName,
      attachmentMime: body.attachmentMime,
    });

    const initialTimeline = [
      {
        time: nowTime,
        title: "Report submitted",
        detail: `${req.user.name} reported this issue.`,
      },
    ];

    const rowToInsert = {
      id: ticketId,
      created_seq: nextSeq,
      title,
      product,
      area_name: areaName,
      area,
      severity,
      status,
      age_hours: 0.1,
      description: String(body.description || "").trim(),
      steps: String(body.steps || "").trim(),
      expected: String(body.expected || "").trim(),
      actual: String(body.actual || "").trim(),
      environment: String(body.environment || `${product} · Web`).trim(),
      attachment_name: attachmentMeta.attachmentName,
      attachment_url: attachmentMeta.attachmentUrl,
      attachment_mime: attachmentMeta.attachmentMime,
      attachment_data_url: "",
      reported_by: req.user.name,
      reporter_email: req.user.email,
      assigned_to: null,
      resolution_summary: "",
      how_verified: "",
      release_version: `AQWise web · v2.8.1 · ${product}`,
      fix_instructions: "",
      confirmed_by_reporter: false,
      updated_at: nowUpdated,
      activities_json: [],
      timeline_json: initialTimeline,
    };

    const { data, error } = await supabaseAdmin
      .from("tickets")
      .insert(rowToInsert)
      .select("*")
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.status(201).json({ ticket: normalizeTicketRow(data) });
  } catch (err) {
    console.error("Create ticket error:", err);
    return res
      .status(500)
      .json({ error: err.message || "Failed to create ticket." });
  }
});

app.patch("/api/tickets/:id", requireAuth, async (req, res) => {
  try {
    const ticketId = req.params.id;
    const body = req.body || {};

    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from("tickets")
      .select("*")
      .eq("id", ticketId)
      .maybeSingle();

    if (fetchErr) {
      return res.status(500).json({ error: fetchErr.message });
    }
    if (!existing) {
      return res.status(404).json({ error: "Ticket not found." });
    }

    const nowTime = formatTimeLabel();
    const activities = parseArrayField(existing.activities_json, []);
    const timeline = parseArrayField(existing.timeline_json, []);

    const updates = {
      updated_at: formatUpdatedLabel(),
    };

    if (typeof body.assignedTo === "string" || body.assignedTo === null) {
      updates.assigned_to = body.assignedTo;
    }

    if (typeof body.status === "string" && body.status.trim()) {
      updates.status = body.status.trim();
    }

    if (typeof body.resolutionSummary === "string") {
      updates.resolution_summary = body.resolutionSummary.trim();
    }

    if (typeof body.howVerified === "string") {
      updates.how_verified = body.howVerified.trim();
    }

    if (typeof body.releaseVersion === "string" && body.releaseVersion.trim()) {
      updates.release_version = body.releaseVersion.trim();
    }

    if (typeof body.fixInstructions === "string") {
      updates.fix_instructions = body.fixInstructions.trim();
    }

    if (typeof body.confirmedByReporter === "boolean") {
      updates.confirmed_by_reporter = body.confirmedByReporter;
      if (body.confirmedByReporter) {
        timeline.unshift({
          time: nowTime,
          title: "Fix confirmed by reporter",
          detail: `${req.user.name} confirmed the fix works as expected.`,
        });
      }
    }

    if (body.action === "claim") {
      updates.assigned_to = req.user.name;
      updates.status = "In progress";
      timeline.unshift({
        time: nowTime,
        title: "Assigned & in progress",
        detail: `${req.user.name} claimed and started working on this ticket.`,
      });
    } else if (body.action === "resolve") {
      updates.assigned_to = existing.assigned_to || req.user.name;
      updates.status = "Resolved";
      timeline.unshift({
        time: nowTime,
        title: `Resolved by ${req.user.name}`,
        detail:
          updates.resolution_summary ||
          `Marked as resolved in ${updates.release_version || existing.release_version}.`,
      });
    } else if (typeof body.comment === "string" && body.comment.trim()) {
      activities.push({
        author: req.user.name,
        time: nowTime,
        text: body.comment.trim(),
      });
      timeline.unshift({
        time: nowTime,
        title: `Update by ${req.user.name}`,
        detail: body.comment.trim(),
      });
    }

    updates.activities_json = activities;
    updates.timeline_json = timeline;

    const { data: updated, error: updateErr } = await supabaseAdmin
      .from("tickets")
      .update(updates)
      .eq("id", ticketId)
      .select("*")
      .single();

    if (updateErr) {
      return res.status(500).json({ error: updateErr.message });
    }

    return res.json({ ticket: normalizeTicketRow(updated) });
  } catch (err) {
    console.error("Update ticket error:", err);
    return res.status(500).json({ error: "Failed to update ticket." });
  }
});

// Fallback SPA / index.html serving if present
app.get("/{*splat}", (req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ error: "API route not found." });
  }
  const indexHtml = path.join(publicDir, "index.html");
  if (fs.existsSync(indexHtml)) {
    return res.sendFile(indexHtml);
  }
  return res.status(200).send("AQWise Issue Desk server is running.");
});

app.listen(PORT, () => {
  console.log(`AQWise Issue Desk running on port ${PORT} with Supabase`);
});