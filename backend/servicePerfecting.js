import { requireApprovedAccount } from "./account.js";
import { json, Router } from "express";
import mysql from "mysql2/promise";
import sanitizeHtml from "sanitize-html";

const languages = ["en", "zh", "bm"];
const textLimit = 65_535;

export function sanitizeContent(html) {
  return sanitizeHtml(html, {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, "img", "font", "u", "s", "del", "ins", "sup", "sub", "colgroup", "col"],
    allowedAttributes: {
      "*": ["style"],
      a: ["href", "title"],
      img: ["src", "alt", "title", "width", "height"],
      font: ["face", "color", "size"],
      td: ["colspan", "rowspan"],
      th: ["colspan", "rowspan", "scope"],
    },
    allowedStyles: {
      "*": {
        "color": [/^[#\w(),. %+-]+$/],
        "background-color": [/^[#\w(),. %+-]+$/],
        "font-family": [/^[\w\s,"'-]+$/],
        "font-size": [/^[\w.%+-]+$/],
        "font-weight": [/^[\w-]+$/],
        "font-style": [/^[\w-]+$/],
        "text-align": [/^[\w-]+$/],
        "text-decoration": [/^[\w\s-]+$/],
      },
    },
    allowedSchemesByTag: { img: ["http", "https", "data"] },
  });
}

const published = 1;
const pending = 2;
const validId = (id) => /^[1-9]\d{0,9}$/.test(id);
const loopbackAddresses = ["127.0.0.1", "::1", "::ffff:127.0.0.1"];
const adminOrigins = ["http://localhost:5174", "http://127.0.0.1:5174", "http://[::1]:5174"];

function displayStatus(status) {
  return status === published ? "Published" : "Pending";
}

function requestLanguage(req) {
  return languages.includes(req.query.lang) ? req.query.lang : "en";
}

function localized(row, prefix, lang) {
  return row[`${prefix}_${lang}`] || row[`${prefix}_en`] ||
    row[`${prefix}_zh`] || row[`${prefix}_bm`];
}

function validTitle(title) {
  return typeof title === "string" && [...title].length <= 191;
}

function validDate(date) {
  if (typeof date !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

function checkedContent(html) {
  if (typeof html !== "string" || Buffer.byteLength(html, "utf8") > textLimit) return null;
  const clean = sanitizeContent(html);
  return Buffer.byteLength(clean, "utf8") <= textLimit ? clean : null;
}

function allowWrite(req, res, next) {
  if (process.env.ADMIN_LOCAL_TITLE_EDITS !== "true" ||
      !adminOrigins.includes(req.get("Origin"))) {
    return res.sendStatus(403);
  }
  next();
}

export default function servicePerfectingRouter() {
  const router = Router();
  const publicRouter = Router();
  const pool = process.env.DB_USER && mysql.createPool({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    socketPath: process.env.DB_SOCKET || undefined,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || "cikk",
    dateStrings: true,
    connectionLimit: 5,
  });

  function requireDatabase(req, res, next) {
    res.set("Cache-Control", "no-store");
    if (!pool) return res.sendStatus(503);
    next();
  }

  router.use((req, res, next) => {
    if (!loopbackAddresses.includes(req.socket.remoteAddress)) return res.sendStatus(403);
    next();
  }, requireDatabase);
  publicRouter.use(requireDatabase, requireApprovedAccount(pool));

  router.get("/", async (req, res) => {
    const lang = requestLanguage(req);

    try {
      const [rows] = await pool.query(`
        SELECT meeting.id, meeting.meetingNm_en, meeting.meetingNm_zh,
               meeting.meetingNm_bm, meeting.status, meeting.publish_dt,
               message.id AS message_id, message.title_en, message.title_zh,
               message.title_bm, message.status AS message_status
        FROM serviceperfects AS meeting
        LEFT JOIN serviceper_contents AS message
          ON message.serviceperfects_id = meeting.id
        ORDER BY meeting.publish_dt DESC, meeting.id DESC, message.id ASC
      `);

      const meetings = new Map();
      for (const row of rows) {
        if (!meetings.has(row.id)) {
          meetings.set(row.id, {
            id: row.id,
            date: row.publish_dt,
            name: localized(row, "meetingNm", lang) || `Meeting #${row.id}`,
            status: displayStatus(row.status),
            messages: [],
          });
        }
        if (row.message_id !== null) {
          meetings.get(row.id).messages.push({
            id: row.message_id,
            title: localized(row, "title", lang) || `Message #${row.message_id}`,
            status: displayStatus(row.status === published ? row.message_status : pending),
          });
        }
      }

      return res.json([...meetings.values()]);
    } catch (error) {
      console.error("Service Perfecting query failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  function addEditRoutes(path, select, update, { includeContent = false } = {}) {
    router.route(path)
      .all((req, res, next) => {
        const { id, messageId } = req.params;
        const ids = messageId === undefined ? [id] : [id, messageId];
        if (!ids.every(validId)) {
          return res.sendStatus(404);
        }
        res.locals.recordIds = ids;
        next();
      })
      .get(async (req, res) => {
        try {
          const [rows] = await pool.execute(select, res.locals.recordIds);
          if (!rows.length) return res.sendStatus(404);
          const [record] = rows;
          if (includeContent) {
            record.content = Object.fromEntries(languages.map((lang) => {
              const html = record[`content_${lang}`];
              delete record[`content_${lang}`];
              return [lang, html === null ? null : sanitizeContent(html)];
            }));
          }
          return res.json(record);
        } catch (error) {
          console.error("Service Perfecting record lookup failed:", error.code || error.name);
          return res.sendStatus(503);
        }
      })
      .put(allowWrite, json({ limit: "2mb" }), async (req, res) => {
        const titles = languages.map((language) => req.body?.[language]);
        if (titles.some((title) => !validTitle(title))) {
          return res.status(400).json({ error: "Enter a title of up to 191 characters for each language." });
        }

        const content = [];
        if (includeContent) {
          if (req.body?.content !== undefined &&
              (!req.body.content || typeof req.body.content !== "object" || Array.isArray(req.body.content))) {
            return res.status(400).json({ error: "Provide message content by language." });
          }
          for (const lang of languages) {
            const html = req.body?.content?.[lang];
            if (html === undefined) {
              content.push(null);
              continue;
            }
            const sanitized = checkedContent(html);
            if (sanitized === null) {
              return res.status(400).json({ error: "Each message body may contain up to 65,535 bytes." });
            }
            content.push(sanitized);
          }
        }

        try {
          const [result] = await pool.execute(update, [
            ...titles.map((title) => title || null),
            ...content,
            ...res.locals.recordIds,
          ]);
          return res.sendStatus(result.affectedRows ? 204 : 404);
        } catch (error) {
          console.error("Service Perfecting record update failed:", error.code || error.name);
          return res.sendStatus(503);
        }
      });
  }

  addEditRoutes(
    "/:id/title",
    `SELECT meetingNm_en AS en, meetingNm_zh AS zh, meetingNm_bm AS bm, publish_dt AS date
     FROM serviceperfects WHERE id = ?`,
    `UPDATE serviceperfects SET meetingNm_en = ?, meetingNm_zh = ?, meetingNm_bm = ?
     WHERE id = ?`,
  );

  addEditRoutes(
    "/:id/messages/:messageId/title",
    `SELECT title_en AS en, title_zh AS zh, title_bm AS bm
     FROM serviceper_contents WHERE serviceperfects_id = ? AND id = ?`,
    `UPDATE serviceper_contents SET title_en = ?, title_zh = ?, title_bm = ?
     WHERE serviceperfects_id = ? AND id = ?`,
  );

  addEditRoutes(
    "/:id/messages/:messageId",
    `SELECT message.title_en AS en, message.title_zh AS zh, message.title_bm AS bm,
            message.readContent_en AS content_en, message.readContent_zh AS content_zh,
            message.readContent_bm AS content_bm,
            meeting.meetingNm_en AS meeting_en, meeting.meetingNm_zh AS meeting_zh,
            meeting.meetingNm_bm AS meeting_bm
     FROM serviceper_contents AS message
     JOIN serviceperfects AS meeting ON meeting.id = message.serviceperfects_id
     WHERE message.serviceperfects_id = ? AND message.id = ?`,
    `UPDATE serviceper_contents
     SET title_en = ?, title_zh = ?, title_bm = ?,
         readContent_en = COALESCE(?, readContent_en),
         readContent_zh = COALESCE(?, readContent_zh),
         readContent_bm = COALESCE(?, readContent_bm)
     WHERE serviceperfects_id = ? AND id = ?`,
    { includeContent: true },
  );

  router.post("/", allowWrite, json(), async (req, res) => {
    const { date, meeting } = req.body ?? {};
    const titles = languages.map((lang) => meeting?.[lang]);
    if (!validDate(date) || titles.some((title) => !validTitle(title) || !title.trim())) {
      return res.status(400).json({ error: "Enter a valid publish date and meeting titles in all three languages." });
    }
    try {
      const [result] = await pool.execute(
        `INSERT INTO serviceperfects
           (meetingNm_en, meetingNm_zh, meetingNm_bm, status, publish_dt, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
        [...titles.map((title) => title.trim()), pending, date],
      );
      return res.status(201).json({ id: result.insertId });
    } catch (error) {
      console.error("Service Perfecting meeting creation failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.post("/:id/messages", allowWrite, json({ limit: "2mb" }), async (req, res) => {
    const { id } = req.params;
    if (!validId(id)) return res.sendStatus(404);
    const { message, content } = req.body ?? {};
    const titles = languages.map((lang) => message?.[lang] ?? "");
    if (!titles.every(validTitle)) {
      return res.status(400).json({ error: "Message titles may contain up to 191 characters." });
    }

    const bodies = languages.map((lang) => checkedContent(content?.[lang] ?? ""));
    if (bodies.includes(null)) {
      return res.status(400).json({ error: "Each message body may contain up to 65,535 bytes." });
    }

    const hasVisibleContent = (body) => sanitizeHtml(body, {
      allowedTags: ["img"],
      allowedAttributes: { img: ["src"] },
    }).replace(/&nbsp;/gi, " ").trim().length > 0;

    const translations = languages.map((_, index) => ({
      title: titles[index].trim() || null,
      body: hasVisibleContent(bodies[index]) ? bodies[index] : null,
    }));
    if (translations.some(({ title, body }) => Boolean(title) !== Boolean(body)) ||
        !translations.some(({ title }) => title)) {
      return res.status(400).json({ error: "Enter a title and content in at least one language. Leave both fields blank for unavailable translations." });
    }

    let connection;
    try {
      connection = await pool.getConnection();
      await connection.beginTransaction();
      const [meetings] = await connection.execute(
        "SELECT id FROM serviceperfects WHERE id = ? FOR UPDATE",
        [id],
      );
      if (!meetings.length) {
        await connection.rollback();
        return res.sendStatus(404);
      }
      const [messages] = await connection.execute(
        "SELECT id FROM serviceper_contents WHERE serviceperfects_id = ? LIMIT 1 FOR UPDATE",
        [id],
      );
      if (messages.length) {
        await connection.rollback();
        return res.status(409).json({ error: "This meeting already has a message. Use its edit button to make changes." });
      }
      const [result] = await connection.execute(
        `INSERT INTO serviceper_contents
           (serviceperfects_id, title_en, title_zh, title_bm, readContent_en, readContent_zh, readContent_bm,
            status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
        [id, ...translations.map(({ title }) => title), ...translations.map(({ body }) => body), pending],
      );
      await connection.execute("UPDATE serviceperfects SET status = ? WHERE id = ?", [pending, id]);
      await connection.commit();
      return res.status(201).json({ id: result.insertId });
    } catch (error) {
      if (connection) {
        try {
          await connection.rollback();
        } catch {
          connection.destroy();
        }
      }
      console.error("Service Perfecting creation failed:", error.code || error.name);
      return res.sendStatus(503);
    } finally {
      connection?.release();
    }
  });

  router.put("/:id/status", allowWrite, json(), async (req, res) => {
    const { id } = req.params;
    if (!validId(id)) return res.sendStatus(404);
    const requestedStatus = req.body?.status;
    if (requestedStatus !== "Published" && requestedStatus !== "Pending") return res.sendStatus(400);
    const status = requestedStatus === "Published" ? published : pending;

    try {
      const [result] = await pool.execute(
        `UPDATE serviceperfects AS meeting
         LEFT JOIN serviceper_contents AS message ON message.serviceperfects_id = meeting.id
         SET meeting.status = ?, message.status = ?
         WHERE meeting.id = ? AND (? = ? OR message.id IS NOT NULL)`,
        [status, status, id, status, pending],
      );
      if (result.affectedRows) return res.sendStatus(204);
      if (status === published) {
        return res.status(409).json({ error: "Add a message before publishing this meeting." });
      }
      return res.sendStatus(404);
    } catch (error) {
      console.error("Service Perfecting status update failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  publicRouter.get(["/", "/:id", "/:id/:messageId"], async (req, res) => {
    const { id, messageId } = req.params;
    if ([id, messageId].some((value) => value !== undefined && !validId(value))) {
      return res.sendStatus(404);
    }
    // requestLanguage only returns a supported column suffix.
    const lang = requestLanguage(req);
    const meetingName = `meeting.meetingNm_${lang}`;
    const title = `message.title_${lang}`;
    const body = `message.readContent_${lang}`;

    try {
      const [rows] = await pool.execute(
        `SELECT meeting.id, ${meetingName} AS name, meeting.publish_dt,
                message.id AS message_id, ${title} AS title${id ? `, ${body} AS body` : ""}
         FROM serviceperfects AS meeting
         JOIN serviceper_contents AS message ON message.serviceperfects_id = meeting.id
         WHERE meeting.status = ? AND message.status = ?
           AND TRIM(${meetingName}) <> '' AND TRIM(${title}) <> '' AND TRIM(${body}) <> ''
           ${id ? "AND meeting.id = ?" : ""}
           ${messageId ? "AND message.id = ?" : ""}
         ORDER BY meeting.publish_dt DESC, meeting.id DESC, message.id ASC`,
        [published, published, ...[id, messageId].filter((value) => value !== undefined)],
      );

      const posts = new Map();
      for (const row of rows) {
        if (!posts.has(row.id)) {
          posts.set(row.id, { id: row.id, name: row.name, date: row.publish_dt, messages: [] });
        }
        const message = { id: row.message_id, title: row.title };
        if (id) message.content = sanitizeContent(row.body);
        posts.get(row.id).messages.push(message);
      }

      if (!id) return res.json([...posts.values()]);
      if (!rows.length) return res.sendStatus(404);
      return res.json(posts.get(rows[0].id));
    } catch (error) {
      console.error("Published Service Perfecting lookup failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  return { adminRouter: router, publicRouter };
}
