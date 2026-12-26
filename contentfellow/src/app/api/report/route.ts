import { isBrand } from "@/lib/auth";
import { api } from "@/lib/http";
import { orgAnalytics } from "@/lib/metrics";
import { STATE_LABEL, type BookingState } from "@/lib/machines";
import { safeCell } from "@/lib/sheets";
const cell = (v: unknown) => `"${String(safeCell(v)).replace(/"/g, '""')}"`;
/** The Results page as a spreadsheet file. Same rows, same permissions. */
export const GET = api({ auth: "user", limit: [20, 60] }, async ({ v }) => {
  const d = v.org ? await orgAnalytics(v, 5000) : { rows: [] }, brand = isBrand(v.org);
  const lines = [["Booking", ...(brand ? ["Creator"] : []), "Status", "Currency", brand ? "Cost" : "Earned", "Views (reported)", "Clicks (reported)", "Sales (reported)", "Post"], ...d.rows.map((r) => [r.public_id, ...(brand ? [r.creator] : []), STATE_LABEL[r.state as BookingState], r.currency, (Number(r.amount) / 100).toFixed(2), r.report?.views, r.report?.clicks, r.report?.sales, r.published_url])];
  return new Response("\ufeff" + lines.map((l) => l.map(cell).join(",")).join("\r\n") + "\r\n", { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="contentfellow-results.csv"' } });
});
