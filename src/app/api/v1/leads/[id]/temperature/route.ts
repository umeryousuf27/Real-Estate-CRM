import { temperatureInput } from "@/contracts";
import { setTemperature } from "@/server/application/leads";
import { parseBody, route } from "@/server/http";

/** POST /api/v1/leads/:id/temperature {temperature} — refused (409) once the lead has visited. */
export const POST = route<{ id: string }>(async ({ req, ctx, deps, params }) => {
  const p = await parseBody(req, temperatureInput);
  return p.ok ? setTemperature(deps, ctx, params.id, p.data.temperature) : p.res;
});
