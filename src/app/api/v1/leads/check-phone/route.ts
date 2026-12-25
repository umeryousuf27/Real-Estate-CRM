import { z } from "zod";
import { checkPhone } from "@/server/application/leads";
import { parseBody, route } from "@/server/http";

const query = z.object({ phone: z.string().trim().min(1, "Enter a mobile number"), except: z.string().optional() });

/** GET /api/v1/leads/check-phone?phone=&except= — null, or the lead that already has this number (agents only learn it's taken). */
export const GET = route(async ({ req, ctx, deps }) => {
  const p = await parseBody(req, query);
  return p.ok ? checkPhone(deps, ctx, p.data.phone, p.data.except) : p.res;
});
