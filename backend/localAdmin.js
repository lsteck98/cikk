import { timingSafeEqual } from "node:crypto";

const loopback = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const origins = new Set(["http://localhost:5174", "http://127.0.0.1:5174", "http://[::1]:5174"]);

export function requireLocalAdmin() {
  const secret = Buffer.from(process.env.ADMIN_USERS_TOKEN || "");
  return (req, res, next) => {
    res.set("Cache-Control", "no-store");
    const token = Buffer.from(req.get("X-Cikk-Admin-Users") || "");
    if (!loopback.has(req.socket.remoteAddress) || !secret.length ||
        secret.length !== token.length || !timingSafeEqual(secret, token)) {
      return res.sendStatus(403);
    }
    next();
  };
}

export function requireAdminOrigin(req, res, next) {
  if (!origins.has(req.get("Origin"))) return res.sendStatus(403);
  next();
}
