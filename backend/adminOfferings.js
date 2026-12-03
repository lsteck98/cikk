import { Router } from "express";
import mysql from "mysql2/promise";
import { requireLocalAdmin } from "./localAdmin.js";
import { offeringStorage } from "./offeringFiles.js";

const limit = 20;
const categories = [
  ["genExpense", "General Expenses"],
  ["hall1_maintenance", "Hall 1 Maintenance & Renovation"],
  ["trainees", "Two-Year Full-Time Training Malaysia"],
  ["gospelWork", "Gospel Work in Malaysia"],
  ["bmTranslate", "BM Translation & Literature Work"],
  ["fullTimers", "Full-Timers (Local)"],
  ["building", "Hall 3 Meeting Hall"],
  ["keningau", "Keningau Building & Construction Work"],
  ["campus", "Campus Work"],
  ["youth", "Youth Work"],
  ["children", "Children’s Work"],
  ["lma", "Lord’s Move to Asia (LMA)"],
  ["lme", "Lord’s Move to Europe (LME)"],
  ["others1", "Other offering"],
  ["others2", "Other offering"],
  ["others3", "Other offering"],
];

function isDate(value) {
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function offeringItems(row) {
  return categories.flatMap(([key, name]) => {
    const cents = Math.round(Number(row[key]) * 100);
    return cents ? [{ key, name: row[`${key}_text`]?.trim() || name, cents }] : [];
  });
}

export default function adminOfferingsRouter() {
  const router = Router();
  const { lookup } = offeringStorage();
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

  router.get("/", async (req, res) => {
    const { from, to } = req.query;
    if (!isDate(from) || !isDate(to) || from > to) {
      return res.status(400).json({ error: "Enter a valid From and To date." });
    }

    const requested = typeof req.query.page === "string" ? Number(req.query.page) : 1;
    const condition = "WHERE s.offerDt BETWEEN ? AND ?";
    const filters = [from, to];

    try {
      const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total FROM offer_slips s ${condition}`, filters);
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const page = Math.min(Number.isSafeInteger(requested) && requested > 0 ? requested : 1, totalPages);
      const [rows] = await pool.execute(
        `SELECT s.id, s.offerDt AS date, s.pay_method_id AS paymentMethod, s.totalOffer,
                h.sublocalname AS hall,${categories.map(([key]) => ` s.${key}`).join(",")},
                s.others1_text, s.others2_text, s.others3_text
         FROM offer_slips s
         LEFT JOIN sub_churchlocals h ON h.id = s.halls_id
         ${condition}
         ORDER BY s.offerDt DESC, s.id DESC LIMIT ? OFFSET ?`,
        [...filters, limit, (page - 1) * limit],
      );
      const slips = new Map();
      if (rows.length) {
        const [files] = await pool.execute(
          `SELECT id, offer_slip_id, offerSlip, offerSlipSys
           FROM offer_files WHERE offer_slip_id IN (${rows.map(() => "?").join(",")}) ORDER BY id`,
          rows.map(({ id }) => id),
        );
        const findSlip = await lookup();
        for (const file of files) {
          const entry = {
            id: file.id,
            name: file.offerSlip || "Offering slip",
            available: Boolean(await findSlip(file.offerSlipSys)),
          };
          const offeringSlips = slips.get(file.offer_slip_id) ?? [];
          offeringSlips.push(entry);
          slips.set(file.offer_slip_id, offeringSlips);
        }
      }

      const offerings = rows.map((row) => {
        const items = offeringItems(row);
        return {
          id: row.id,
          date: row.date,
          hall: row.hall,
          paymentMethod: row.paymentMethod === 1 ? "Bank Transfer" : row.paymentMethod ? `Method ${row.paymentMethod}` : null,
          items,
          totalCents: row.totalOffer === null
            ? items.reduce((sum, item) => sum + item.cents, 0)
            : Math.round(Number(row.totalOffer) * 100),
          slips: slips.get(row.id) ?? [],
        };
      });
      return res.json({ offerings, page, limit, total, totalPages });
    } catch (error) {
      console.error("Admin offering lookup failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.get("/slips/:id", async (req, res, next) => {
    const { id } = req.params;
    if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 4_294_967_295) return res.sendStatus(404);
    try {
      const [[file]] = await pool.execute("SELECT offerSlipSys FROM offer_files WHERE id = ?", [id]);
      const findSlip = await lookup();
      const path = await findSlip(file?.offerSlipSys);
      if (!path) return res.sendStatus(404);
      return res.download(path, (error) => { if (error) next(error); });
    } catch (error) {
      console.error("Offering slip lookup failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  return router;
}
