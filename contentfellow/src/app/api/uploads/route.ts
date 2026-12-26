import { api } from "@/lib/http";
import { AppError, bad } from "@/lib/errors";
import { MAX_UPLOAD, saveUpload } from "@/lib/uploads";
export const POST = api({ auth: "user", limit: [40, 3600] }, async ({ req, v }) => {
  if (!v.org) throw bad("Create a brand or creator account first.");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_UPLOAD + 10_000) throw new AppError(413, "too_large", "Files can be up to 25 MB. Share a link for larger ones.");
  const f = await req.formData().catch(() => { throw bad("Choose a file to upload."); }), file = f.get("file");
  if (!(file instanceof File)) throw bad("Choose a file to upload.");
  return { upload: await saveUpload(v, file, f.get("public") === "1") };
});
