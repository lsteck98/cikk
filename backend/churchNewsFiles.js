import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { findAdminSlip, resolveSlipDirectory } from "./adminFiles.js";

export const newsPdfColumns = new Map([["en", "engFile"], ["zh", "chiFile"], ["bm", "bmFile"]]);

export function churchNewsStorage() {
  const uploadDirectory = process.env.CHURCH_NEWS_UPLOAD_DIR
    ? resolve(process.env.CHURCH_NEWS_UPLOAD_DIR)
    : fileURLToPath(new URL("./uploads/church-news/", import.meta.url));
  const archiveDirectory = resolveSlipDirectory(process.env.CHURCH_NEWS_ARCHIVE_DIR);

  async function pdfLookup() {
    const [uploads, archive] = await Promise.all([resolveSlipDirectory(uploadDirectory), archiveDirectory]);
    return async (name) => {
      if (typeof name !== "string" || !name.toLowerCase().endsWith(".pdf")) return null;
      return await findAdminSlip(uploads, name) || await findAdminSlip(archive, name);
    };
  }

  return { uploadDirectory, pdfLookup };
}

export function sendChurchNewsPdf(req, res, next, path, filename) {
  const finish = (error) => { if (error) next(error); };
  res.type("application/pdf").set("X-Content-Type-Options", "nosniff");
  if (req.query.view === "1") {
    res.set("Content-Disposition", "inline");
    return res.sendFile(path, finish);
  }
  return res.download(path, filename, finish);
}
