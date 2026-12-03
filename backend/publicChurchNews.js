import { requireApprovedAccount } from "./account.js";
import { Router } from "express";
import mysql from "mysql2/promise";
import { churchNewsStorage, newsPdfColumns, sendChurchNewsPdf } from "./churchNewsFiles.js";

export default function publicChurchNewsRouter() {
  const router = Router();
  const { pdfLookup } = churchNewsStorage();
  const pool = process.env.DB_USER && mysql.createPool({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    socketPath: process.env.DB_SOCKET || undefined,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || "cikk",
    dateStrings: true,
    connectionLimit: 3,
  });

  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!pool) return res.sendStatus(503);
    next();
  });
  router.use(requireApprovedAccount(pool));
  router.param("lang", (req, res, next, lang) => {
    const column = newsPdfColumns.get(lang);
    if (!column) return res.sendStatus(404);
    res.locals.pdfColumn = column;
    next();
  });

  router.get("/:lang", async (req, res) => {
    const column = res.locals.pdfColumn;
    try {
      const [rows] = await pool.query(
        `SELECT id, issue, issueDate AS date, ${column} AS filename
         FROM announces WHERE status = 1 AND LOWER(TRIM(${column})) LIKE '%.pdf'
           AND YEAR(issueDate) = YEAR(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR))
         ORDER BY issueDate DESC, id DESC`,
      );
      const pdfPath = await pdfLookup();
      const issues = await Promise.all(rows.map(async ({ filename, ...issue }) => ({
        ...issue,
        available: Boolean(await pdfPath(filename)),
      })));
      return res.json(issues);
    } catch (error) {
      console.error("Public Church News lookup failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.get("/:lang/:id/pdf", async (req, res, next) => {
    const { lang, id } = req.params;
    if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 4_294_967_295) return res.sendStatus(404);
    try {
      const [[row]] = await pool.execute(
        `SELECT ${res.locals.pdfColumn} AS filename FROM announces WHERE id = ? AND status = 1`, [id],
      );
      const pdfPath = await pdfLookup();
      const path = await pdfPath(row?.filename);
      if (!path) return res.sendStatus(404);
      return sendChurchNewsPdf(req, res, next, path, `church-news-${id}-${lang.toUpperCase()}.pdf`);
    } catch (error) {
      console.error("Public Church News PDF lookup failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  return router;
}
