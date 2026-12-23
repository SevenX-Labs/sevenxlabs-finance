import { clientRoute, fail, readBody, reply, tooMany, withinRateLimit } from "@/lib/portal-auth";
import { createUpload } from "@/lib/portal-files";

/** Step 1 of an upload: returns the URL the browser then sends the file to. */
export const POST = clientRoute([], async (portal, request) => {
  const body = await readBody(request);
  const folder =
    body.folder === "tasks" && portal.allowTaskRequests
      ? "tasks"
      : body.folder === "payments" && portal.showPayments && portal.showPayButton
        ? "payments"
        : null;
  if (!folder) return fail(403, "Uploads are turned off for your portal.");
  if (!(await withinRateLimit(`${portal.id}:upload`, 5))) return tooMany();
  const upload = await createUpload(portal, folder, body);
  return "error" in upload ? fail(400, upload.error) : reply(upload);
});
