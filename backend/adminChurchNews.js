import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { Router } from "express";
import multer from "multer";
import mysql from "mysql2/promise";
import { requireAdminOrigin, requireLocalAdmin } from "./localAdmin.js";
import { churchNewsStorage, newsPdfColumns, sendChurchNewsPdf } from "./churchNewsFiles.js";

const fileFields = [...newsPdfColumns];
const limit = 20;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024, files: 3, fields: 4, fieldSize: 1024, parts: 8 },
}).fields(fileFields.map(([name]) => ({ name, maxCount: 1 })));

function acceptPdfs(req, res, next) {
  if (!req.is("multipart/form-data")) return res.sendStatus(415);
  upload(req, res, (error) => {
    if (error) {
      const tooLarge = error.code === "LIMIT_FILE_SIZE";
      return res.status(tooLarge ? 413 : 400).json({
        error: tooLarge ? "Each PDF must be 12 MB or smaller." : "Check the uploaded news files and try again.",
      });
    }
    next();
  });
}

function validDate(value) {
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d\d-\d\d$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export default function adminChurchNewsRouter() {
  const router = Router();
  const { uploadDirectory, pdfLookup } = churchNewsStorage();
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
  router.param("id", (req, res, next, id) =>
    /^[1-9]\d{0,9}$/.test(id) && Number(id) <= 4_294_967_295 ? next() : res.sendStatus(404),
  );

  router.get("/", async (req, res) => {
    const requested = typeof req.query.page === "string" ? Number(req.query.page) : 1;
    try {
      const [[{ total }]] = await pool.query("SELECT COUNT(*) AS total FROM announces");
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const page = Math.min(Number.isSafeInteger(requested) && requested > 0 ? requested : 1, totalPages);
      const [issues] = await pool.execute(
        `SELECT id, issue, issueDate AS date, IF(status = 1, 'Published', 'Pending') AS status
         FROM announces ORDER BY issueDate DESC, id DESC LIMIT ? OFFSET ?`,
        [limit, (page - 1) * limit],
      );
      return res.json({ issues, page, totalPages, total, limit });
    } catch (error) {
      console.error("Church News list failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.get("/:id", async (req, res) => {
    try {
      const [[row]] = await pool.execute(
        "SELECT issue, issueDate AS date, status, engFile, chiFile, bmFile FROM announces WHERE id = ?", [req.params.id],
      );
      if (!row) return res.sendStatus(404);
      const pdfPath = await pdfLookup();
      const files = await Promise.all(fileFields.map(async ([lang, column]) => [
        lang, row[column] ? { name: row[column], available: Boolean(await pdfPath(row[column])) } : null,
      ]));
      return res.json({ issue: row.issue, date: row.date, status: row.status === 1 ? "Published" : "Pending", files: Object.fromEntries(files) });
    } catch (error) {
      console.error("Church News issue lookup failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  async function saveIssue(req, res) {
    const { id } = req.params;
    const { date, status } = req.body;
    const issue = typeof req.body.issue === "string" ? req.body.issue.trim() : "";
    if (!issue || [...issue].length > 191 || !validDate(date) || !["pending", "published"].includes(status)) {
      return res.status(400).json({ error: "Enter a valid issue date and issue number." });
    }

    const remove = req.body.remove === undefined ? [] : typeof req.body.remove === "string" ? req.body.remove.split(",") : null;
    if (!remove || remove.some((lang) => !newsPdfColumns.has(lang)) || (!id && remove.length)) {
      return res.status(400).json({ error: "Check the PDFs selected for removal." });
    }

    const uploads = fileFields.map(([lang]) => req.files?.[lang]?.[0]);
    if (uploads.some((file) => file && file.buffer.subarray(0, 5).toString("ascii") !== "%PDF-")) {
      return res.status(400).json({ error: "Upload a valid PDF for each selected file." });
    }

    const written = [];
    try {
      const [[existing]] = id ? await pool.execute(
        "SELECT engFile, chiFile, bmFile FROM announces WHERE id = ?", [id],
      ) : [[]];
      if (id && !existing) return res.sendStatus(404);
      const hasPdf = fileFields.some(([lang, column], index) =>
        uploads[index] || (!remove.includes(lang) && existing?.[column]),
      );
      if (status === "published" && !hasPdf) {
        return res.status(400).json({ error: "Upload at least one language PDF before submitting." });
      }

      if (uploads.some(Boolean)) await mkdir(uploadDirectory, { recursive: true, mode: 0o700 });
      const filenames = [];
      for (const [index, file] of uploads.entries()) {
        if (!file) {
          filenames.push(remove.includes(fileFields[index][0]) ? "" : null);
          continue;
        }
        const original = basename(file.originalname, ".pdf").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 100);
        const filename = `${randomUUID()}-${original || fileFields[index][0]}.pdf`;
        const path = join(uploadDirectory, filename);
        await writeFile(path, file.buffer, { flag: "wx", mode: 0o600 });
        written.push(path);
        filenames.push(filename);
      }
      const code = status === "published" ? 1 : 2;
      if (id) {
        const [result] = await pool.execute(
          `UPDATE announces SET issue = ?, issueDate = ?, status = ?,
             engFile = COALESCE(?, engFile), chiFile = COALESCE(?, chiFile), bmFile = COALESCE(?, bmFile),
             updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
          [issue, date, code, ...filenames, id],
        );
        if (result.affectedRows) return res.sendStatus(204);
        await Promise.allSettled(written.map((path) => unlink(path)));
        return res.sendStatus(404);
      }
      const [result] = await pool.execute(
        `INSERT INTO announces (issue, issueDate, status, engFile, chiFile, bmFile, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [issue, date, code, ...filenames.map((name) => name ?? "")],
      );
      return res.status(201).json({ id: result.insertId });
    } catch (error) {
      await Promise.allSettled(written.map((path) => unlink(path)));
      console.error("Church News issue save failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  }

  router.post("/", requireAdminOrigin, acceptPdfs, saveIssue);
  router.put("/:id", requireAdminOrigin, acceptPdfs, saveIssue);

  router.get("/:id/files/:lang", async (req, res, next) => {
    const column = newsPdfColumns.get(req.params.lang);
    if (!column) return res.sendStatus(404);
    try {
      const [[file]] = await pool.execute(`SELECT ${column} AS name FROM announces WHERE id = ?`, [req.params.id]);
      const pdfPath = await pdfLookup();
      const path = await pdfPath(file?.name);
      if (!path) return res.sendStatus(404);
      return sendChurchNewsPdf(req, res, next, path);
    } catch (error) {
      console.error("Church News PDF lookup failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  return router;
}
