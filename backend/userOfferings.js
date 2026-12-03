import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { Router } from "express";
import multer from "multer";
import mysql from "mysql2/promise";
import { getSession, requireApprovedAccount, sameOrigin } from "./account.js";
import { offeringStorage } from "./offeringFiles.js";

const categories = ["genExpense", "hall1_maintenance", "trainees", "gospelWork", "bmTranslate",
  "fullTimers", "building", "keningau", "children", "youth", "campus", "lme", "lma"];
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 1, fieldSize: 8192, parts: 3 },
}).single("receipt");

function receiptType(buffer) {
  if (!buffer) return null;
  if (buffer.subarray(0, 5).toString() === "%PDF-") return "pdf";
  if (buffer.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) return "png";
  if (buffer.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"))) return "jpg";
  return null;
}

function cents(value = "") {
  if (value === "") return 0;
  if (typeof value !== "string" || !/^\d{1,6}(?:\.\d{1,2})?$/.test(value)) return NaN;
  const [whole, fraction = ""] = value.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

function validDate(value) {
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value && value <= today;
}

export default function userOfferingsRouter() {
  const router = Router();
  const { uploadDirectory } = offeringStorage();
  const pool = process.env.DB_USER && mysql.createPool({
    host: process.env.DB_HOST || "127.0.0.1", port: Number(process.env.DB_PORT || 3306),
    socketPath: process.env.DB_SOCKET || undefined, user: process.env.DB_USER,
    password: process.env.DB_PASSWORD, database: process.env.DB_NAME || "cikk", connectionLimit: 3,
  });

  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!pool) return res.sendStatus(503);
    next();
  });
  router.use(requireApprovedAccount(pool));

  router.get("/districts", async (req, res) => {
    try {
      const [rows] = await pool.query(`
        SELECT id, sublocalname AS en, sublocalname_zh AS zh, sublocalname_bm AS bm
        FROM sub_churchlocals WHERE churchlocalities_id = 1 AND status = 1 ORDER BY position, id
      `);
      return res.json(rows);
    } catch (error) {
      console.error("Offering districts lookup failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.post("/", sameOrigin, (req, res, next) => {
    if (!getSession(req)) return res.sendStatus(401);
    upload(req, res, (error) => error ? res.status(400).json({ error: "receipt" }) : next());
  }, async (req, res) => {
    const session = getSession(req);
    if (!session) return res.sendStatus(401);
    let data;
    try { data = JSON.parse(req.body?.offering); } catch { return res.status(400).json({ error: "details" }); }
    const { date, district, amounts, custom, key } = data ?? {};
    if (!validDate(date) || typeof district !== "string" || !/^\d{1,10}$/.test(district) ||
        typeof key !== "string" || !/^[0-9a-f-]{36}$/.test(key) ||
        !Array.isArray(custom) || custom.length !== 3 ||
        !amounts || typeof amounts !== "object" || Array.isArray(amounts)) {
      return res.status(400).json({ error: "details" });
    }
    const fixed = categories.map((category) => cents(amounts[category]));
    const other = custom.map((item) => ({
      name: typeof item?.category === "string" ? item.category.trim() : "",
      cents: cents(item?.amount),
    }));
    const total = [...fixed, ...other.map((item) => item.cents)].reduce((sum, value) => sum + value, 0);
    if (!Number.isSafeInteger(total) || total < 1 || total > 99_999_999 ||
        other.some((item) => [...item.name].length > 191 || Boolean(item.name) !== Boolean(item.cents))) {
      return res.status(400).json({ error: "amount" });
    }
    const extension = receiptType(req.file?.buffer);
    if (!extension) return res.status(400).json({ error: "receipt" });

    let connection;
    let path;
    let committed = false;
    try {
      connection = await pool.getConnection();
      await connection.beginTransaction();
      const [[user]] = await connection.execute("SELECT id FROM users WHERE id = ? AND statuses_id = 1 FOR UPDATE", [session.id]);
      if (!user || !getSession(req)) return res.sendStatus(401);
      const [[existing]] = await connection.execute("SELECT id FROM offer_slips WHERE submissionKey = ? AND users_id = ?", [key, user.id]);
      if (existing) return res.json({ id: existing.id });
      const [[hall]] = await connection.execute(
        "SELECT id FROM sub_churchlocals WHERE id = ? AND churchlocalities_id = 1 AND status = 1", [district],
      );
      if (!hall) return res.status(400).json({ error: "details" });

      const filename = `${randomUUID()}.${extension}`;
      const original = basename(req.file.originalname).slice(0, 191) || `receipt.${extension}`;
      await mkdir(uploadDirectory, { recursive: true, mode: 0o700 });
      const target = join(uploadDirectory, filename);
      await writeFile(target, req.file.buffer, { flag: "wx", mode: 0o600 });
      path = target;
      const columns = [
        "users_id", "offerDt", "halls_id", "pay_method_id", ...categories,
        "others1_text", "others1", "others2_text", "others2", "others3_text", "others3",
        "totalOffer", "submissionKey",
      ];
      const values = [
        user.id, date, hall.id, 1, ...fixed.map((value) => value / 100),
        ...other.flatMap((item) => [item.name || null, item.cents / 100]), total / 100, key,
      ];
      const [result] = await connection.execute(
        `INSERT INTO offer_slips (${columns.join(", ")}, created_at, updated_at)
         VALUES (${values.map(() => "?").join(", ")}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`, values,
      );
      await connection.execute(
        `INSERT INTO offer_files (offer_slip_id, offerSlip, offerSlipSys, created_at, updated_at)
         VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`, [result.insertId, original, filename],
      );
      await connection.commit();
      committed = true;
      return res.status(201).json({ id: result.insertId });
    } catch (error) {
      console.error("Offering submission failed:", error.code || error.name);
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
      if (path && !committed) await unlink(path).catch(() => {});
    }
  });

  return router;
}
