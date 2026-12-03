import { realpath, stat } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";

const slipExtensions = new Set([".pdf", ".png", ".jpg", ".jpeg", ".docx"]);

export function resolveSlipDirectory(directory) {
  return directory ? realpath(directory).catch(() => null) : Promise.resolve(null);
}

export async function findAdminSlip(root, filename) {
  if (!root || typeof filename !== "string" || !filename || basename(filename) !== filename ||
      filename.includes("\\") || !slipExtensions.has(extname(filename).toLowerCase())) return null;
  try {
    const path = await realpath(join(root, filename));
    if (dirname(path) !== root || !(await stat(path)).isFile()) return null;
    return path;
  } catch {
    return null;
  }
}

