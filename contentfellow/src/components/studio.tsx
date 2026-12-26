import type { ReactNode } from "react";
import { Header } from "./site";
import { SideNav } from "./nav";
export function Studio({ items, label, children }: { items: [string, string, number?][]; label: string; children: ReactNode }) {
  return <><Header /><div className="mx-auto max-w-7xl lg:flex lg:gap-8 lg:px-6 lg:py-8"><SideNav items={items} label={label} /><main id="main" className="min-w-0 flex-1 px-4 py-6 lg:px-0 lg:py-0">{children}</main></div></>;
}
