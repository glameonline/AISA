import Link from "next/link";
import { Shell } from "@/components/site";
export default function NotFound() { return <Shell><div className="py-16 text-center"><h1>We could not find that page</h1><p className="mt-2 text-muted">It may have moved, or it may not be public.</p><div className="mt-6 flex justify-center gap-3"><Link className="btn-primary" href="/marketplace">Find creators</Link><Link className="btn-plain" href="/help">Get help</Link></div></div></Shell>; }
