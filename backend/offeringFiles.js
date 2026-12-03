import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { findAdminSlip, resolveSlipDirectory } from "./adminFiles.js";

export function offeringStorage() {
  const uploadDirectory = process.env.OFFERING_UPLOAD_DIR
    ? resolve(process.env.OFFERING_UPLOAD_DIR)
    : fileURLToPath(new URL("./uploads/offerings/", import.meta.url));
  const archive = resolveSlipDirectory(process.env.OFFERING_SLIPS_DIR);

  async function lookup() {
    const [uploads, oldFiles] = await Promise.all([resolveSlipDirectory(uploadDirectory), archive]);
    return async (name) => await findAdminSlip(uploads, name) || await findAdminSlip(oldFiles, name);
  }

  return { uploadDirectory, lookup };
}
