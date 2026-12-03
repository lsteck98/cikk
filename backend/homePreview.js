import { Router } from "express";
import mysql from "mysql2/promise";
import sanitizeHtml from "sanitize-html";
import { churchNewsStorage, newsPdfColumns } from "./churchNewsFiles.js";

function preview(html, title) {
  const text = sanitizeHtml(html.replace(/<\/(?:p|div|li|h[1-6])\s*>|<br\s*\/?\s*>/gi, " "), {
    allowedTags: [], allowedAttributes: {},
  }).trim().replace(/\s+/g, " ");
  const withoutTitle = text.startsWith(title) ? text.slice(title.length).trimStart() : text;
  const characters = Array.from(withoutTitle);
  return characters.length > 380 ? characters.slice(0, 380).join("").trimEnd() + "…" : withoutTitle;
}

export default function homePreviewRouter() {
  const router = Router();
  const { pdfLookup } = churchNewsStorage();
  const pool = process.env.DB_USER && mysql.createPool({
    host: process.env.DB_HOST || "127.0.0.1", port: Number(process.env.DB_PORT || 3306),
    socketPath: process.env.DB_SOCKET || undefined, user: process.env.DB_USER,
    password: process.env.DB_PASSWORD, database: process.env.DB_NAME || "cikk",
    dateStrings: true, connectionLimit: 3,
  });

  router.get("/:lang", async (req, res) => {
    res.set("Cache-Control", "no-store");
    const { lang } = req.params;
    const pdfColumn = newsPdfColumns.get(lang);
    if (!pdfColumn) return res.sendStatus(404);
    if (!pool) return res.sendStatus(503);
    const postsLang = lang === "bm" ? "en" : lang;
    const heading = `m.meetingNm_${postsLang}`;
    const title = `c.title_${postsLang}`;
    const body = `c.readContent_${postsLang}`;
    try {
      const [[posts], [[issue]], [events]] = await Promise.all([
        pool.query(`SELECT m.id AS meetingId, ${heading} AS meeting, m.publish_dt AS date,
          c.id, ${title} AS title, ${body} AS body
          FROM serviceperfects m JOIN serviceper_contents c ON c.serviceperfects_id = m.id
          WHERE m.status = 1 AND c.status = 1 AND TRIM(${heading}) <> '' AND TRIM(${title}) <> '' AND TRIM(${body}) <> ''
          ORDER BY m.publish_dt DESC, m.id DESC, c.id LIMIT 3`),
        pool.query(`SELECT id, issue, issueDate AS date, ${pdfColumn} AS filename FROM announces
          WHERE status = 1 AND LOWER(TRIM(${pdfColumn})) LIKE '%.pdf'
            AND YEAR(issueDate) = YEAR(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR))
          ORDER BY issueDate DESC, id DESC LIMIT 1`),
        pool.query(`SELECT id, COALESCE(NULLIF(event_${lang}, ''), NULLIF(event_en, ''), NULLIF(event_zh, ''), event_bm) AS title
          FROM events WHERE status = 2 AND YEAR(date_from) > 0 AND date_to >= date_from
          AND date_to >= DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR))
          ORDER BY date_from DESC, date_to DESC, id DESC LIMIT 3`),
      ]);
      const lookup = await pdfLookup();
      return res.json({
        posts: posts.map(({ body, ...post }, index) => ({
          ...post, path: `/service-perfecting/${post.meetingId}/${post.id}`,
          ...(index === 0 ? { preview: preview(body, post.title) } : {}),
        })),
        news: issue ? { id: issue.id, issue: issue.issue, date: issue.date, available: Boolean(await lookup(issue.filename)) } : null,
        events,
      });
    } catch (error) {
      console.error("Homepage preview failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });
  return router;
}
