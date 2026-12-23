import { adminRoute, fail, readBody, reply } from "@/lib/portal-auth";
import { createUpload } from "@/lib/portal-files";

export const POST = adminRoute(async (portal, request) => {
  const upload = await createUpload(portal, "deliverables", await readBody(request));
  return "error" in upload ? fail(400, upload.error) : reply(upload);
});
