import { contentMeta, ContentPage } from "@/components/content-page";
type P = { params: Promise<{ slug: string }> };
export const generateMetadata = async ({ params }: P) => contentMeta("help", (await params).slug);
export default async function Page({ params }: P) { return <ContentPage section="help" slug={(await params).slug} />; }
