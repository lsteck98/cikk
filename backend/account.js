import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { json, Router } from "express";
import mysql from "mysql2/promise";

const bcryptRounds = 10;
const minimumPasswordLength = 12;
const waitingStatus = 2;
const memberRole = 2;
const malaysiaCountryId = 136;
const genders = new Map([["brother", 1], ["sister", 2]]);
const languages = new Set(["en", "zh", "bm"]);
const sessionLength = 2 * 24 * 60 * 60 * 1000;
const attemptWindow = 15 * 60 * 1000;
const sessions = new Map();
const attempts = new Map();
const cookieName = "cikk_session";
const fallbackHash = bcrypt.hashSync(randomBytes(18).toString("hex"), bcryptRounds);
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/api",
};

const cleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of sessions) if (entry.expiresAt <= now) sessions.delete(key);
  for (const [key, entry] of attempts) if (entry.expiresAt <= now) attempts.delete(key);
}, 60_000);
cleanup.unref();

export function revokeUserSessions(userId) {
  for (const [token, session] of sessions) {
    if (session.id === Number(userId)) sessions.delete(token);
  }
}

function sessionToken(req) {
  return req.headers.cookie?.match(/(?:^|;\s*)cikk_session=([a-f0-9]{64})(?:;|$)/)?.[1];
}

export function getSession(req) {
  const token = sessionToken(req);
  const session = sessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    sessions.delete(token);
    return null;
  }
  return { token, id: session.id };
}

export function requireApprovedAccount(pool) {
  return async (req, res, next) => {
    const session = getSession(req);
    if (!session) return res.sendStatus(401);
    try {
      const [[user]] = await pool.execute("SELECT id FROM users WHERE id = ? AND statuses_id = 1", [session.id]);
      if (!user || getSession(req)?.token !== session.token) return res.sendStatus(401);
      next();
    } catch (error) {
      console.error("Account access check failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  };
}

function startSession(req, res, userId) {
  const token = randomBytes(32).toString("hex");
  sessions.delete(sessionToken(req));
  sessions.set(token, { id: userId, expiresAt: Date.now() + sessionLength });
  return res.cookie(cookieName, token, { ...cookieOptions, maxAge: sessionLength })
    .clearCookie(cookieName, { ...cookieOptions, path: "/api/account" }).sendStatus(204);
}

function phoneVariants(identifier) {
  if (!/^\+?[0-9(). -]+$/.test(identifier)) return [];
  const digits = identifier.replace(/\D/g, "");
  if (digits.length < 6 || digits.length > 20) return [];
  const international = digits.startsWith("00") ? digits.slice(2) : digits;
  const variants = new Set([digits, international, `00${international}`]);
  if (international.startsWith("60")) {
    variants.add(`0${international.slice(2)}`);
  } else if (international.startsWith("0")) {
    const malaysia = `60${international.slice(1)}`;
    variants.add(malaysia);
    variants.add(`00${malaysia}`);
  }
  return [...variants];
}

function fitsPasswordHash(password) {
  return typeof password === "string" && password.length > 0 && Buffer.byteLength(password, "utf8") <= 72;
}

function passwordError(password, confirmation) {
  if (!fitsPasswordHash(password) || [...password].length < minimumPasswordLength) return "invalid_password";
  if (password !== confirmation) return "password_mismatch";
  return null;
}

function storedHash(password) {
  return /^\$2[aby]\$\d{2}\$[./0-9A-Za-z]{53}$/.test(password) ? password : null;
}

export function sameOrigin(req, res, next) {
  const origin = req.get("Origin");
  if (!origin || ![`http://${req.get("Host")}`, `https://${req.get("Host")}`].includes(origin)) {
    return res.sendStatus(403);
  }
  next();
}

function limitAttempts(req, res, next) {
  const key = `${req.path}:${req.ip}`;
  const maximum = req.path === "/login" ? 30 : 8;
  const now = Date.now();
  const entry = attempts.get(key);
  if (entry && entry.expiresAt > now) {
    if (entry.count >= maximum) {
      res.set("Retry-After", String(Math.ceil((entry.expiresAt - now) / 1000)));
      return res.sendStatus(429);
    }
    entry.count += 1;
  } else {
    attempts.set(key, { count: 1, expiresAt: now + attemptWindow });
  }
  next();
}

function validBirthDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "1900-01-01") return false;
  const date = new Date(`${value}T00:00:00Z`);
  const todayInKuching = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value && value <= todayInKuching;
}

function lookupId(value) {
  return /^[1-9]\d{0,9}$/.test(value) && Number(value) <= 4_294_967_295;
}

export default function accountRouter() {
  const router = Router();
  const pool = process.env.DB_USER && mysql.createPool({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    socketPath: process.env.DB_SOCKET || undefined,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || "cikk",
    connectionLimit: 4,
  });

  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  router.get("/registration-options", async (req, res) => {
    if (!pool) return res.sendStatus(503);
    try {
      const [[countries], [localities]] = await Promise.all([
        pool.query("SELECT id, name FROM countries ORDER BY name"),
        pool.query("SELECT id, churchlocalname AS name FROM churchlocalities WHERE status = 1 ORDER BY position, name"),
      ]);
      return res.json({ countries, localities, defaultCountry: malaysiaCountryId });
    } catch (error) {
      console.error("Registration options lookup failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.post("/register", sameOrigin, limitAttempts, json({ limit: "4kb" }), async (req, res) => {
    if (!pool) return res.sendStatus(503);
    const read = (key) => typeof req.body?.[key] === "string" ? req.body[key].trim() : "";
    const name = read("name");
    const chineseName = read("chineseName");
    const email = read("email").toLowerCase();
    const phone = read("phone");
    const dateOfBirth = read("dateOfBirth");
    const homeAddress = read("homeAddress");
    const country = read("country");
    const locality = read("locality");
    const gender = genders.get(req.body?.gender);
    const locale = languages.has(req.body?.lang) ? req.body.lang : "en";
    const { password, confirmPassword } = req.body ?? {};

    if (!name || [...name].length > 191 || [...chineseName].length > 191 ||
        email.length > 191 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        !/^\+?[0-9(). -]{6,32}$/.test(phone) || phone.replace(/\D/g, "").length < 6 ||
        !gender || !homeAddress || [...homeAddress].length > 500 || !lookupId(country) || !lookupId(locality)) {
      return res.status(400).json({ error: "invalid_details" });
    }
    if (!validBirthDate(dateOfBirth)) {
      return res.status(400).json({ error: "invalid_birth_date" });
    }
    const error = passwordError(password, confirmPassword);
    if (error) return res.status(400).json({ error });

    try {
      const hash = await bcrypt.hash(password, bcryptRounds);
      const [result] = await pool.execute(
        `INSERT INTO users
         (name, chiName, email, phoneNo, genders_id, dob, homeAdd, country, churchlocals_id,
          statuses_id, roles_id, locale, password, created_at, updated_at)
         SELECT ?, ?, ?, ?, ?, ?, ?, country.id, locality.id, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
         FROM countries country
         JOIN churchlocalities locality ON locality.id = ? AND locality.status = 1
         WHERE country.id = ?`,
        [name, chineseName || null, email, phone, gender, dateOfBirth, homeAddress,
          waitingStatus, memberRole, locale, hash, locality, country],
      );
      if (!result.affectedRows) return res.status(400).json({ error: "invalid_details" });
      return res.sendStatus(202);
    } catch (error) {
      // Return the same response for existing addresses without changing their accounts.
      if (error.code === "ER_DUP_ENTRY") return res.sendStatus(202);
      console.error("Account registration failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.post("/login", sameOrigin, limitAttempts, json({ limit: "4kb" }), async (req, res) => {
    if (!pool) return res.sendStatus(503);
    const value = req.body?.identifier ?? req.body?.email;
    const identifier = typeof value === "string" ? value.trim() : "";
    const password = req.body?.password;
    if (!identifier || identifier.length > 191 || !fitsPasswordHash(password)) {
      return res.sendStatus(401);
    }

    try {
      const phones = identifier.includes("@") ? [] : phoneVariants(identifier);
      const [accounts] = phones.length
        ? await pool.execute(
            `SELECT id, password FROM users WHERE REGEXP_REPLACE(phoneNo, '[^0-9]', '')
             IN (${phones.map(() => "?").join(", ")}) LIMIT 2`, phones,
          )
        : await pool.execute("SELECT id, password FROM users WHERE email = ? LIMIT 1", [identifier]);
      const user = accounts.length === 1 ? accounts[0] : null;
      const hash = storedHash(user?.password);
      const matches = await bcrypt.compare(password, hash || fallbackHash);
      if (!user || !hash || !matches) return res.sendStatus(401);

      const [access] = await pool.execute(
        "UPDATE users SET today_login = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR) WHERE id = ? AND statuses_id = 1 AND BINARY password = ?",
        [user.id, hash],
      );
      if (!access.affectedRows) {
        const [[account]] = await pool.execute("SELECT statuses_id FROM users WHERE id = ?", [user.id]);
        if (account?.statuses_id === 2) return res.status(403).json({ error: "approval_required" });
        return res.sendStatus(401);
      }

      return startSession(req, res, user.id);
    } catch (error) {
      console.error("Account sign-in failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.get("/me", async (req, res) => {
    const session = getSession(req);
    if (!session) return res.sendStatus(401);

    try {
      const [[user]] = await pool.execute(
        `SELECT u.id, u.name, u.roles_id = 1 AS isAdmin, u.chiName AS chineseName, u.email, u.phoneNo AS phone, u.homeAdd AS homeAddress,
                COALESCE(NULLIF(l.shortNm, ''), l.churchlocalname, NULLIF(u.otherlocals, '')) AS locality,
                d.sublocalname AS hall
         FROM users u
         LEFT JOIN churchlocalities l ON l.id = u.churchlocals_id
         LEFT JOIN sub_churchlocals d ON d.id = u.subChurchlocals_id AND d.churchlocalities_id = u.churchlocals_id
         WHERE u.id = ? AND u.statuses_id = 1`,
        [session.id],
      );
      if (!user || !sessions.has(session.token)) {
        sessions.delete(session.token);
        return res.clearCookie(cookieName, cookieOptions).sendStatus(401);
      }
      return res.json({ ...user, isAdmin: Boolean(user.isAdmin) });
    } catch (error) {
      console.error("Account lookup failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.put("/password", sameOrigin, limitAttempts, json({ limit: "4kb" }), async (req, res) => {
    const session = getSession(req);
    if (!session) return res.sendStatus(401);

    const { currentPassword, password, confirmPassword } = req.body ?? {};
    const validationError = passwordError(password, confirmPassword);
    if (validationError) return res.status(400).json({ error: validationError });
    if (!fitsPasswordHash(currentPassword)) {
      return res.status(400).json({ error: "incorrect_current_password" });
    }

    try {
      const [[user]] = await pool.execute(
        "SELECT password FROM users WHERE id = ? AND statuses_id = 1", [session.id],
      );
      if (!user || !sessions.has(session.token)) return res.sendStatus(401);
      const hash = storedHash(user.password);
      if (!hash || !await bcrypt.compare(currentPassword, hash)) {
        return res.status(400).json({ error: "incorrect_current_password" });
      }

      const replacement = await bcrypt.hash(password, bcryptRounds);
      if (!getSession(req)) return res.sendStatus(401);
      const [result] = await pool.execute(
        "UPDATE users SET password = ?, remember_token = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND statuses_id = 1 AND BINARY password = ?",
        [replacement, session.id, hash],
      );
      if (!result.affectedRows || !getSession(req)) return res.sendStatus(401);
      revokeUserSessions(session.id);
      return startSession(req, res, session.id);
    } catch (error) {
      console.error("Account password update failed:", error.code || error.name);
      return res.sendStatus(503);
    }
  });

  router.post("/logout", sameOrigin, (req, res) => {
    sessions.delete(sessionToken(req));
    res.clearCookie(cookieName, { ...cookieOptions, path: "/api/account" });
    return res.clearCookie(cookieName, cookieOptions).sendStatus(204);
  });

  return router;
}
