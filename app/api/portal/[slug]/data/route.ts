import { clientRoute, reply } from "@/lib/portal-auth";
import { getPortalData } from "@/lib/portal-data";

export const GET = clientRoute([], async (portal) => reply(await getPortalData(portal)));
