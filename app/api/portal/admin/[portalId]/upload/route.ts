import { adminRoute, fail, readBody, reply } from "@/lib/portal-auth";
import { createUpload } from "@/lib/portal-files";

export const POST = adminRoute(async (portal, request) => {
  const body = await readBody(request);
  const folder = body.folder === "files" ? "files" : "deliverables";
  const upload = await createUpload(portal, folder, body);
  return "error" in upload ? fail(400, upload.error) : reply(upload);
});
