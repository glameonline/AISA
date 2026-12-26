import { mgmt } from "@/lib/mgmt";
import { adminMetrics } from "@/lib/metrics";
import { isDemo } from "@/lib/env";
export const GET = mgmt("metrics:read", async () => ({ demo: isDemo, metrics: await adminMetrics(isDemo) }));
