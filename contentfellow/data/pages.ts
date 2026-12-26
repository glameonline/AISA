export interface Page { slug: string; section: "guide" | "help" | "legal"; title: string; description: string; answer: string; body: string; published?: boolean }
export const PAGES: Page[] = [];
