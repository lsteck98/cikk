import { json, Router } from "express";
import mysql from "mysql2/promise";
import { revokeUserSessions } from "./account.js";

import { requireLocalAdmin, requireAdminOrigin } from "./localAdmin.js";
const statuses = new Map([["active", 1], ["waiting", 2]]);
const pageSizes = [10, 25, 50, 100];

export default function adminUsersRouter() {
  const router = Router();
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

  router.use(requireLocalAdmin(), (req, res, next) => {
    if (!pool) return res.sendStatus(503);
    next();
  });

  router.get("/summary", async (req, res) => {
    try {
      const [rows] = await pool.execute(
        `SELECT LOWER(TRIM(locale)) AS language, COUNT(*) AS total
         FROM users WHERE statuses_id = ? GROUP BY LOWER(TRIM(locale))`,
        [statuses.get("active")],
      );
      const languages = { en: 0, zh: 0, bm: 0, other: 0 };
      let active = 0;
      for (const { language, total } of rows) {
        const count = Number(total);
        languages[["en", "zh", "bm"].includes(language) ? language : "other"] += count;
        active += count;
      }
      return res.json({ active, languages });
    } catch (error) {
      console.error("Admin user summary failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.get("/", async (req, res) => {
    const status = statuses.get(req.query.status) ?? statuses.get("active");
    const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 191) : "";
    const requestedLimit = Number(req.query.limit);
    const limit = pageSizes.includes(requestedLimit) ? requestedLimit : 50;
    const requestedPage = Number(req.query.page);
    const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    const where = `WHERE u.statuses_id = ? AND (
      ? = '' OR LOCATE(?, u.name) > 0 OR LOCATE(?, u.chiName) > 0
      OR LOCATE(?, u.email) > 0 OR LOCATE(?, u.phoneNo) > 0
    )`;
    const filters = [status, search, search, search, search, search];

    try {
      const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total FROM users u ${where}`, filters);
      const currentPage = Math.min(page, Math.max(1, Math.ceil(total / limit)));
      const [users] = await pool.execute(
        `SELECT u.id, u.name, u.chiName AS chineseName, u.email, u.phoneNo AS phone,
                COALESCE(NULLIF(locality.shortNm, ''), locality.churchlocalname, NULLIF(u.otherlocals, '')) AS locality,
                district.sublocalname AS hall, u.today_login AS lastAccess, u.created_at AS registeredAt
         FROM users u
         LEFT JOIN churchlocalities locality ON locality.id = u.churchlocals_id
         LEFT JOIN sub_churchlocals district
           ON district.id = u.subChurchlocals_id AND district.churchlocalities_id = u.churchlocals_id
         ${where}
         ORDER BY u.today_login DESC, u.id DESC
         LIMIT ? OFFSET ?`,
        [...filters, limit, (currentPage - 1) * limit],
      );
      return res.json({ users, total, page: currentPage });
    } catch (error) {
      console.error("Admin user list failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.put("/:id/status", requireAdminOrigin, json({ limit: "1kb" }), async (req, res) => {
    const { id } = req.params;
    if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 4_294_967_295) return res.sendStatus(404);

    const status = statuses.get(req.body?.status);
    if (status === undefined) return res.sendStatus(400);

    try {
      const [result] = await pool.execute(
        "UPDATE users SET statuses_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND statuses_id IN (1, 2) AND statuses_id <> ?",
        [status, id, status],
      );
      if (result.affectedRows) {
        if (status === statuses.get("waiting")) revokeUserSessions(id);
        return res.sendStatus(204);
      }

      const [[user]] = await pool.execute("SELECT statuses_id FROM users WHERE id = ?", [id]);
      if (!user) return res.sendStatus(404);
      return res.sendStatus(user.statuses_id === status ? 204 : 409);
    } catch (error) {
      console.error("Admin user status update failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  return router;
}
