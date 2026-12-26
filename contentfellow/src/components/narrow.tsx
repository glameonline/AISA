import type { ReactNode } from "react";
import { Shell } from "./site";
export const Narrow = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => <Shell><div className="mx-auto max-w-lg"><h1>{title}</h1>{note && <p className="mt-1 text-muted">{note}</p>}<div className="mt-6">{children}</div></div></Shell>;
