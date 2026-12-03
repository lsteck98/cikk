import { json, Router } from "express";
import mysql from "mysql2/promise";
import { requireLocalAdmin, requireAdminOrigin } from "./localAdmin.js";
import { findAdminSlip, resolveSlipDirectory } from "./adminFiles.js";
import { sanitizeContent } from "./servicePerfecting.js";

const languages = ["EN", "ZH", "BM"];
const statuses = { 2: "Open", 3: "Closed", 4: "Event ended" };
const statusCodes = new Map([["Open", 2], ["Closed", 3], ["Event ended", 4]]);
const eligibility = new Map([["brothers", 1], ["sisters", 2], ["all", 3]]);
const paymentLabels = { 1: "Unpaid", 2: "Processing", 3: "Paid" };
const payments = new Map([["Unpaid", 1], ["Processing", 2], ["Paid", 3], ["Pending", 1], ["Under Review", 2]]);
const registrationLabels = { 1: "Pending", 2: "Registered", 3: "Rejected" };
const registrationStatuses = new Map([["Registered", 2], ["Rejected", 3]]);
const registrationLanguages = { 1: "English", 2: "中文", 3: "BM" };

const validId = (value) => /^[1-9]\d{0,9}$/.test(String(value)) && Number(value) <= 4_294_967_295;
const validName = (value) => typeof value === "string" && [...value].length <= 191;
const displayDate = (value) => value && value !== "0000-00-00" ? value : "";

function validDate(value) {
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d\d-\d\d$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function eventSummary(row) {
  return {
    id: row.id,
    titleEN: row.event_en || row.event_zh || row.event_bm || `Event #${row.id}`,
    from: displayDate(row.date_from),
    to: displayDate(row.date_to),
    status: statuses[row.status] ?? "Closed",
  };
}

function sendError(res, status, message) {
  return res.status(status).json({ error: message });
}

function validateEvent(body) {
  const { from, to, status, requireAge, requireIC, videoTraining, registrationOptions } = body ?? {};
  if (!validDate(from) || !validDate(to) || from > to) return { error: "Enter a valid event date range." };
  if (!statusCodes.has(status) || !eligibility.has(body.eligibility) ||
      [requireAge, requireIC, videoTraining].some((value) => typeof value !== "boolean")) {
    return { error: "Check the event settings." };
  }
  const titles = languages.map((lang) => body[`title${lang}`] ?? "");
  if (!titles.every(validName) || !titles.some((title) => title.trim())) return { error: "Enter at least one event title, up to 191 characters per language." };
  const notes = languages.map((lang) => body[`description${lang}`]);
  if (notes.some((note) => note !== undefined && (typeof note !== "string" || Buffer.byteLength(note) > 65_535))) {
    return { error: "Each event description may contain up to 65,535 bytes." };
  }
  const descriptions = notes.map((note) => note === undefined ? null : sanitizeContent(note));
  if (descriptions.some((note) => note !== null && Buffer.byteLength(note) > 65_535)) {
    return { error: "Each event description may contain up to 65,535 bytes." };
  }
  if (!Array.isArray(registrationOptions) || registrationOptions.length > 100) return { error: "Check the registration options." };

  const options = [];
  const optionIds = new Set();
  for (const option of registrationOptions) {
    const names = languages.map((lang) => option?.[`name${lang}`] ?? "");
    const id = option?.id === undefined ? null : Number(option.id);
    const fee = option?.fee;
    if ((id !== null && (!validId(option.id) || optionIds.has(id))) ||
        !names.every(validName) || !names.some((name) => name.trim()) ||
        typeof fee !== "number" || !Number.isFinite(fee) || fee < 0 || fee > 999999.99) {
      return { error: "Check the registration option names and fees." };
    }
    if (id !== null) optionIds.add(id);
    options.push({ id, values: [...names.map((name) => name.trim() || null), fee] });
  }

  return {
    eventValues: [...titles.map((title) => title.trim() || null), ...descriptions,
      from, to, statusCodes.get(status), Number(requireAge), Number(videoTraining), eligibility.get(body.eligibility), Number(requireIC)],
    options,
  };
}

export default function adminEventsRouter() {
  const router = Router();
  const receiptRoot = resolveSlipDirectory(process.env.EVENT_RECEIPTS_DIR);
  const pool = process.env.DB_USER && mysql.createPool({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    socketPath: process.env.DB_SOCKET || undefined,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || "cikk",
    dateStrings: true,
    connectionLimit: 4,
  });

  router.use(requireLocalAdmin(), (req, res, next) => {
    if (!pool) return res.sendStatus(503);
    next();
  });
  router.param("id", (req, res, next, id) => validId(id) ? next() : res.sendStatus(404));
  router.param("registrationId", (req, res, next, id) => validId(id) ? next() : res.sendStatus(404));

  async function transaction(res, work) {
    let connection;
    try {
      connection = await pool.getConnection();
      await connection.beginTransaction();
      const result = await work(connection);
      if (result.status >= 400) await connection.rollback();
      else await connection.commit();
      if (result.error) return sendError(res, result.status, result.error);
      if (result.data) return res.status(result.status).json(result.data);
      return res.sendStatus(result.status);
    } catch (error) {
      if (connection) {
        try { await connection.rollback(); } catch { connection.destroy(); }
      }
      console.error("Admin event change failed:", error.code || error.name);
      return res.sendStatus(503);
    } finally {
      connection?.release();
    }
  }

  router.get("/", async (req, res) => {
    const requested = typeof req.query.page === "string" ? Number(req.query.page) : 1;
    const limit = 20;
    try {
      const [[{ total }]] = await pool.query("SELECT COUNT(*) AS total FROM events");
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const page = Math.min(Number.isSafeInteger(requested) && requested > 0 ? requested : 1, totalPages);
      const [rows] = await pool.execute(`
        SELECT id, event_en, event_zh, event_bm, date_from, date_to, status
        FROM events ORDER BY date_from DESC, date_to DESC, id DESC
        LIMIT ? OFFSET ?
      `, [limit, (page - 1) * limit]);
      return res.json({ events: rows.map(eventSummary), page, limit, total, totalPages });
    } catch (error) {
      console.error("Admin events list failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.get("/:id", async (req, res) => {
    const { id } = req.params;
    try {
      const [[row]] = await pool.execute(
        `SELECT id, event_en, event_zh, event_bm, note_en, note_zh, note_bm,
                date_from, date_to, status, age, videoTraining, viewByGender, ic_number
         FROM events WHERE id = ?`, [id],
      );
      if (!row) return res.sendStatus(404);
      const [options] = await pool.execute(
        `SELECT id, package_name_en AS nameEN, package_name_zh AS nameZH,
                package_name_bm AS nameBM, package_fee AS fee
         FROM event_packages WHERE events_id = ? ORDER BY id`, [id],
      );
      const event = {
        ...eventSummary(row),
        titleEN: row.event_en ?? "",
        titleZH: row.event_zh ?? "",
        titleBM: row.event_bm ?? "",
        descriptionEN: sanitizeContent(row.note_en ?? ""),
        descriptionZH: sanitizeContent(row.note_zh ?? ""),
        descriptionBM: sanitizeContent(row.note_bm ?? ""),
        requireAge: row.age === 1,
        requireIC: row.ic_number === 1,
        videoTraining: row.videoTraining === 1,
        eligibility: [...eligibility].find(([, value]) => value === row.viewByGender)?.[0] ?? "all",
        registrationOption: options.length > 0,
      };
      return res.json({ event, options });
    } catch (error) {
      console.error("Admin event lookup failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  async function saveEvent(req, res) {
    const existingId = req.params.id;
    const { error, eventValues, options } = validateEvent(req.body);
    if (error) return sendError(res, 400, error);

    return transaction(res, async (connection) => {
      let eventId = existingId;
      if (existingId) {
        const [[event]] = await connection.execute("SELECT id FROM events WHERE id = ? FOR UPDATE", [eventId]);
        if (!event) return { status: 404 };
        const [existing] = await connection.execute("SELECT id FROM event_packages WHERE events_id = ? FOR UPDATE", [eventId]);
        const retainedIds = new Set(options.map(({ id }) => id).filter(Boolean));
        if ([...retainedIds].some((id) => !existing.some((option) => option.id === id))) {
          return { status: 409, error: "Registration options changed. Reload the event and try again." };
        }
        for (const { id } of existing) {
          if (retainedIds.has(id)) continue;
          const [[registration]] = await connection.execute(
            "SELECT id FROM event_users WHERE events_id = ? AND registrationOption = ? LIMIT 1 FOR UPDATE",
            [eventId, id],
          );
          if (registration) return { status: 409, error: "An option with registrations cannot be removed." };
          await connection.execute("DELETE FROM event_packages WHERE id = ? AND events_id = ?", [id, eventId]);
        }
        await connection.execute(
          `UPDATE events SET event_en = ?, event_zh = ?, event_bm = ?,
            note_en = COALESCE(?, note_en), note_zh = COALESCE(?, note_zh), note_bm = COALESCE(?, note_bm),
            date_from = ?, date_to = ?, status = ?, age = ?, videoTraining = ?, viewByGender = ?, ic_number = ?,
            updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
          [...eventValues, eventId],
        );
      } else {
        if (options.some(({ id }) => id !== null)) return { status: 400, error: "New options cannot use existing IDs." };
        const [result] = await connection.execute(
          `INSERT INTO events (event_en, event_zh, event_bm, note_en, note_zh, note_bm,
            date_from, date_to, status, age, videoTraining, viewByGender, ic_number, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          eventValues,
        );
        eventId = result.insertId;
      }
      for (const { id, values } of options) {
        if (id !== null) {
          await connection.execute(
            `UPDATE event_packages SET package_name_en = ?, package_name_zh = ?, package_name_bm = ?,
              package_fee = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND events_id = ?`,
            [...values, id, eventId],
          );
        } else {
          await connection.execute(
            `INSERT INTO event_packages (package_name_en, package_name_zh, package_name_bm,
              package_fee, events_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [...values, eventId],
          );
        }
      }
      return existingId ? { status: 204 } : { status: 201, data: { id: eventId } };
    });
  }

  router.post("/", requireAdminOrigin, json({ limit: "2mb" }), saveEvent);
  router.put("/:id", requireAdminOrigin, json({ limit: "2mb" }), saveEvent);

  async function hasTrainingRecords(connection, eventId, userId) {
    const [[table]] = await connection.query(
      "SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'video_train_users'",
    );
    if (!table) return false;
    const [[record]] = await connection.execute(
      `SELECT id FROM video_train_users WHERE events_id = ? ${userId ? "AND users_id = ?" : ""} LIMIT 1 FOR UPDATE`,
      userId ? [eventId, userId] : [eventId],
    );
    return Boolean(record);
  }

  router.delete("/:id", requireAdminOrigin, (req, res) => transaction(res, async (connection) => {
    const { id } = req.params;
    const [[event]] = await connection.execute("SELECT id FROM events WHERE id = ? FOR UPDATE", [id]);
    if (!event) return { status: 404 };
    const [[registration]] = await connection.execute("SELECT id FROM event_users WHERE events_id = ? LIMIT 1 FOR UPDATE", [id]);
    if (registration) return { status: 409, error: "This event has registrations. Remove them before deleting the event." };
    if (await hasTrainingRecords(connection, id)) return { status: 409, error: "This event has linked video training records." };
    await connection.execute("DELETE FROM event_packages WHERE events_id = ?", [id]);
    await connection.execute("DELETE FROM events WHERE id = ?", [id]);
    return { status: 204 };
  }));

  router.get("/:id/registrations", async (req, res) => {
    const ageDate = `COALESCE(
      CASE WHEN YEAR(e.date_from) > 0 THEN e.date_from END,
      DATE(r.created_at),
      DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR))
    )`;
    try {
      const [rows] = await pool.execute(
        `SELECT r.id, r.users_id AS userId, u.name AS fullName, u.chiName AS chineseName,
                u.phoneNo AS phone, u.email, u.genders_id AS gender,
                CASE WHEN e.ic_number = 1 THEN u.ic_number END AS icNumber,
                COALESCE(
                  CASE WHEN l.churchlocalname = 'Others' THEN NULLIF(TRIM(u.otherlocals), '') END,
                  NULLIF(l.shortNm, ''), l.churchlocalname, NULLIF(TRIM(u.otherlocals), '')
                ) AS locality,
                d.sublocalname AS hall,
                CASE
                  WHEN e.age <> 1 OR e.age IS NULL THEN NULL
                  WHEN r.age > 0 THEN r.age
                  WHEN YEAR(u.dob) > 0 AND u.dob <= ${ageDate}
                    THEN TIMESTAMPDIFF(YEAR, u.dob, ${ageDate})
                END AS age,
                r.languages_id AS language,
                r.videoTrainingOption AS trainingType, r.paymentStatus, r.registerStatus, r.paymentSlip,
                COALESCE(p.package_name_en,p.package_name_zh,p.package_name_bm) AS registrationOption,
                COALESCE(p.package_fee, e.fees, 0) AS fee, DATE(r.created_at) AS registeredAt
         FROM event_users r JOIN events e ON e.id = r.events_id
         LEFT JOIN users u ON u.id = r.users_id
         LEFT JOIN churchlocalities l ON l.id = u.churchlocals_id
         LEFT JOIN sub_churchlocals d ON d.id = u.subChurchlocals_id AND d.churchlocalities_id = u.churchlocals_id
         LEFT JOIN event_packages p ON p.id = r.registrationOption AND p.events_id = r.events_id
         WHERE r.events_id = ? ORDER BY r.registerStatus, r.id`, [req.params.id],
      );
      const root = await receiptRoot;
      const participants = await Promise.all(rows.map(async ({ paymentSlip, registerStatus, ...row }) => ({
        ...row,
        fullName: row.fullName || `User #${row.userId}`,
        gender: ({ 1: "Brother", 2: "Sister" })[row.gender] || "",
        language: registrationLanguages[row.language] || "",
        trainingType: ({ 1: "Full-time", 2: "Part-time" })[row.trainingType] || "",
        paymentStatus: paymentLabels[row.paymentStatus] ?? "Unpaid",
        registrationStatus: registrationLabels[registerStatus] ?? "Unknown",
        hasReceipt: Boolean(paymentSlip),
        receiptAvailable: Boolean(await findAdminSlip(root, paymentSlip)),
      })));
      return res.json(participants);
    } catch (error) {
      console.error("Event registrations lookup failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.get("/:id/registrations/:registrationId/receipt", async (req, res, next) => {
    try {
      const [[registration]] = await pool.execute(
        "SELECT paymentSlip FROM event_users WHERE events_id = ? AND id = ?",
        [req.params.id, req.params.registrationId],
      );
      const path = await findAdminSlip(await receiptRoot, registration?.paymentSlip);
      if (!path) return res.sendStatus(404);
      return res.download(path, (error) => { if (error) next(error); });
    } catch (error) {
      console.error("Event receipt lookup failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.put("/:id/registrations/:registrationId/status", requireAdminOrigin, json({ limit: "1kb" }), async (req, res) => {
    const status = registrationStatuses.get(req.body?.status);
    if (status === undefined) return res.sendStatus(400);
    try {
      const [result] = await pool.execute(
        "UPDATE event_users SET registerStatus = ?, updated_at = CURRENT_TIMESTAMP WHERE events_id = ? AND id = ?",
        [status, req.params.id, req.params.registrationId],
      );
      return res.sendStatus(result.affectedRows ? 204 : 404);
    } catch (error) {
      console.error("Event registration status update failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.put("/:id/registrations/:registrationId/payment", requireAdminOrigin, json({ limit: "1kb" }), async (req, res) => {
    const status = payments.get(req.body?.status);
    if (status === undefined) return res.sendStatus(400);
    try {
      const [result] = await pool.execute(
        "UPDATE event_users SET paymentStatus = ?, updated_at = CURRENT_TIMESTAMP WHERE events_id = ? AND id = ?",
        [status, req.params.id, req.params.registrationId],
      );
      return res.sendStatus(result.affectedRows ? 204 : 404);
    } catch (error) {
      console.error("Event registration payment update failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.delete("/:id/registrations/:registrationId", requireAdminOrigin, (req, res) =>
    transaction(res, async (connection) => {
      const ids = [req.params.id, req.params.registrationId];
      const [[registration]] = await connection.execute(
        "SELECT users_id FROM event_users WHERE events_id = ? AND id = ? FOR UPDATE", ids,
      );
      if (!registration) return { status: 404 };
      if (await hasTrainingRecords(connection, req.params.id, registration.users_id)) {
        return { status: 409, error: "This registration has linked video training records." };
      }
      await connection.execute("DELETE FROM event_users WHERE events_id = ? AND id = ?", ids);
      return { status: 204 };
    }),
  );

  return router;
}
