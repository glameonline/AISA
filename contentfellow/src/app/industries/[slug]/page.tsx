import { SeoListing, seoMeta } from "@/components/seo-listing";
type P = { params: Promise<{ slug: string }> };
export const generateMetadata = async ({ params }: P) => seoMeta({ kind: "industries", path: [(await params).slug] });
export default async function Page({ params }: P) { return <SeoListing kind="industries" path={[(await params).slug]} />; }
