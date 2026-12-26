import { contentMeta, ContentPage } from "@/components/content-page";
type P = { params: Promise<{ slug: string }> };
export const generateMetadata = async ({ params }: P) => contentMeta("guide", (await params).slug);
export default async function Page({ params }: P) { return <ContentPage section="guide" slug={(await params).slug} />; }
