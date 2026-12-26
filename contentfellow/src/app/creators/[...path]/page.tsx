import { SeoListing, seoMeta } from "@/components/seo-listing";
type P = { params: Promise<{ path: string[] }> };
export const generateMetadata = async ({ params }: P) => seoMeta({ kind: "creators", path: (await params).path });
export default async function Page({ params }: P) { return <SeoListing kind="creators" path={(await params).path} />; }
