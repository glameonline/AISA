import { randomToken } from "./crypto";
import { env } from "./env";
import { providerById, sign, verifySignature, type ProviderEvent } from "./payments";
/** Builds a signed event and passes it through the same signature check a real webhook meets. */
export function sandboxEvent(e: Omit<ProviderEvent, "id">): ProviderEvent {
  const body = JSON.stringify({ id: `sbx_evt_${randomToken(9)}`, ...e }), p = providerById("sandbox");
  if (!verifySignature(body, sign(body, env.SANDBOX_WEBHOOK_SECRET), p.secret())) throw new Error("sandbox signature failed");
  return p.parse(body);
}
