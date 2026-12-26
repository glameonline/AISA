/** An error that is safe to show to the person using the app. */
export class AppError extends Error {
  constructor(public status: number, public code: string, message: string, public extra?: Record<string, unknown>) { super(message); }
}
export const notFound = (what = "That page") => new AppError(404, "not_found", `${what} could not be found.`);
export const forbidden = (m = "You do not have access to this.") => new AppError(403, "forbidden", m);
export const bad = (m: string, code = "invalid") => new AppError(400, code, m);
