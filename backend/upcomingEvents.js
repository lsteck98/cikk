import { Router, json } from "express";
import mysql from "mysql2/promise";
import { getSession, requireApprovedAccount, sameOrigin } from "./account.js";
import { sanitizeContent } from "./servicePerfecting.js";

const languageIds = new Map([["en", 1], ["zh", 2], ["bm", 3]]);
const trainingTypes = new Map([["full_time", 1], ["part_time", 2]]);
const registrationStatuses = { 1: "pending", 2: "registered", 3: "rejected" };
const paymentStatuses = { 1: "unpaid", 2: "processing", 3: "paid" };
const registrationPriority = "FIELD(registerStatus, 3, 1, 2) DESC, id DESC";
const currentDate = "DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR))";
const validDates = "YEAR(date_from) > 0 AND date_to >= date_from";
const registrationOpen = `status = 2 AND date_to >= ${currentDate}`;
const publicVisibility = `status IN (2, 3) AND ${validDates}`;
const eventFields = `id, event_en, event_zh, event_bm, date_from, date_to, fees,
  (${registrationOpen}) AS registration_open`;
const validId = (value) => typeof value === "string" && /^[1-9]\d{0,9}$/.test(value) && Number(value) <= 4_294_967_295;
const localized = (row, field, lang) => row[`${field}_${lang}`] || row[`${field}_en`] || row[`${field}_zh`] || row[`${field}_bm`] || "";
const canRegister = (event, user) => [null, 0, 3].includes(event.viewByGender) || event.viewByGender === user.gender;

function summary(row, lang) {
  return {
    id: row.id,
    title: localized(row, "event", lang) || `Event #${row.id}`,
    from: row.date_from,
    to: row.date_to,
    open: Boolean(row.registration_open),
    fee: row.fees,
  };
}

function registrationSummary(row) {
  return {
    registration: row?.registration_id ? registrationStatuses[row.registerStatus] || "pending" : null,
    payment: paymentStatuses[row?.paymentStatus] ?? null,
  };
}

async function getViewer(connection, id, lock = false) {
  const [[viewer]] = await connection.execute(
    `SELECT genders_id AS gender,
            CASE WHEN YEAR(dob) > 0 AND dob <= ${currentDate} THEN TIMESTAMPDIFF(YEAR, dob, ${currentDate}) END AS age
     FROM users WHERE id = ? AND statuses_id = 1 ${lock ? "FOR UPDATE" : ""}`,
    [id],
  );
  return viewer;
}

export default function upcomingEventsRouter() {
  const router = Router();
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

  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!pool) return res.sendStatus(503);
    next();
  });
  router.use(requireApprovedAccount(pool));

  router.param("id", (req, res, next, id) => validId(id) ? next() : res.sendStatus(404));

  router.get("/", async (req, res) => {
    const lang = languageIds.has(req.query.lang) ? req.query.lang : "en";
    try {
      const session = getSession(req);
      const [rows] = await pool.execute(
        `SELECT e.*, r.id AS registration_id, r.registerStatus, r.paymentStatus
         FROM (SELECT ${eventFields} FROM events WHERE ${publicVisibility}) e
         LEFT JOIN event_users r ON r.id = (
           SELECT id FROM event_users
           WHERE events_id = e.id AND users_id = ?
             AND EXISTS (SELECT 1 FROM users WHERE id = ? AND statuses_id = 1)
           ORDER BY ${registrationPriority} LIMIT 1
         )
         ORDER BY e.date_from DESC, e.date_to DESC, e.id DESC`,
        [session?.id ?? null, session?.id ?? null],
      );
      const signedIn = session && getSession(req)?.token === session.token;
      return res.json(rows.map((row) => ({
        ...summary(row, lang),
        ...registrationSummary(signedIn ? row : null),
      })));
    } catch (error) {
      console.error("Upcoming events lookup failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.get("/:id", async (req, res) => {
    const lang = languageIds.has(req.query.lang) ? req.query.lang : "en";
    const { id } = req.params;
    try {
      const [[event]] = await pool.execute(
        `SELECT ${eventFields}, note_en, note_zh, note_bm, videoTraining, viewByGender, ic_number
         FROM events WHERE id = ? AND ${publicVisibility}`, [id],
      );
      if (!event) return res.sendStatus(404);

      const [packages] = await pool.execute(
        `SELECT id, package_name_en, package_name_zh, package_name_bm, package_fee
         FROM event_packages WHERE events_id = ? ORDER BY id`, [id],
      );
      const session = getSession(req);
      let viewer = null;
      if (session) {
        const profile = await getViewer(pool, session.id);
        if (profile && getSession(req)?.id === session.id) {
          const [[registration]] = await pool.execute(
            `SELECT id AS registration_id, registerStatus, paymentStatus
             FROM event_users WHERE events_id = ? AND users_id = ?
             ORDER BY ${registrationPriority} LIMIT 1`, [id, session.id],
          );
          if (getSession(req)?.token === session.token) {
            viewer = {
              eligible: canRegister(event, profile),
              ...registrationSummary(registration),
            };
          }
        }
      }

      return res.json({
        ...summary(event, lang),
        description: sanitizeContent(localized(event, "note", lang)),
        requireIC: event.ic_number === 1,
        videoTraining: event.videoTraining === 1,
        packages: packages.map((option) => ({
          id: option.id,
          name: localized(option, "package_name", lang) || `#${option.id}`,
          fee: option.package_fee,
        })),
        viewer,
      });
    } catch (error) {
      console.error("Upcoming event lookup failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.post("/:id/registrations", sameOrigin, json({ limit: "2kb" }), async (req, res) => {
    const session = getSession(req);
    if (!session) return res.sendStatus(401);

    const { id } = req.params;
    const body = req.body ?? {};
    const language = languageIds.get(body.language);
    if (!language) return res.status(400).json({ error: "language" });

    let connection;
    let committed = false;
    try {
      connection = await pool.getConnection();
      await connection.beginTransaction();
      const [[event]] = await connection.execute(
        `SELECT id, age, videoTraining, viewByGender, ic_number FROM events
         WHERE id = ? AND ${registrationOpen} AND ${validDates} FOR UPDATE`, [id],
      );
      const profile = event && await getViewer(connection, session.id, true);
      if (!event) return res.status(409).json({ error: "closed" });
      if (!profile || !getSession(req)) return res.sendStatus(401);
      if (!canRegister(event, profile)) return res.status(403).json({ error: "eligibility" });

      const [[existing]] = await connection.execute(
        "SELECT id FROM event_users WHERE events_id = ? AND users_id = ? LIMIT 1 FOR UPDATE",
        [id, session.id],
      );
      if (existing) return res.status(409).json({ error: "existing" });

      const [[packageCount]] = await connection.execute("SELECT COUNT(*) AS total FROM event_packages WHERE events_id = ?", [id]);
      let packageId = null;
      if (packageCount.total) {
        if (!validId(body.packageId)) return res.status(400).json({ error: "package" });
        const [[option]] = await connection.execute("SELECT id FROM event_packages WHERE events_id = ? AND id = ?", [id, body.packageId]);
        if (!option) return res.status(400).json({ error: "package" });
        packageId = option.id;
      }

      const training = event.videoTraining === 1 ? trainingTypes.get(body.training) : null;
      if (training === undefined) return res.status(400).json({ error: "training" });

      const age = event.age === 1 ? profile.age : null;

      if (event.ic_number === 1) {
        const icNumber = typeof body.icNumber === "string" ? body.icNumber.trim() : "";
        if (!/^[A-Za-z0-9][A-Za-z0-9 -]{3,39}$/.test(icNumber)) {
          return res.status(400).json({ error: "ic" });
        }
        await connection.execute("UPDATE users SET ic_number = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [icNumber, session.id]);
      }

      await connection.execute(
        `INSERT INTO event_users (events_id, users_id, languages_id, registerStatus, paymentStatus,
          videoTrainingOption, registrationOption, age, created_at, updated_at)
         VALUES (?, ?, ?, 1, 1, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [id, session.id, language, training, packageId, age],
      );
      await connection.commit();
      committed = true;
      return res.status(201).json({ status: "pending" });
    } catch (error) {
      console.error("Event registration failed:", error.code || error.name);
      return res.sendStatus(503);
    } finally {
      if (connection) {
        try {
          if (!committed) await connection.rollback();
          connection.release();
        } catch {
          connection.destroy();
        }
      }
    }
  });

  return router;
}
