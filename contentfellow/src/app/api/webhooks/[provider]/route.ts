import { applyProviderEvent } from "@/lib/bookings";
import { providerById, verifySignature } from "@/lib/payments";
import { securityEvent } from "@/lib/audit";
import { errorResponse } from "@/lib/http";
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  try {
    const p = providerById((await params).provider);
    const body = await req.text();
    if (body.length > 500_000 || !verifySignature(body, req.headers.get("stripe-signature") ?? req.headers.get("x-signature"), p.secret())) {
      await securityEvent("webhook_rejected", null, null, { provider: p.id });
      return Response.json({ error: { code: "bad_signature", message: "Signature check failed." } }, { status: 400 });
    }
    const e = p.parse(body);
    return Response.json({ result: e.type === "ignored" ? "ignored" : await applyProviderEvent(p.id, e) });
  } catch (e) { return errorResponse(e); }
}
