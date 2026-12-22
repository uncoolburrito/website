import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Studio Ghibli Style Art with AI",
    description:
        "Ramiz Rahman writes on Studio Ghibli style AI art, creative work, and where the conversation lands.",
    alternates: {
        canonical: "https://www.ramiz.studio/blogs/studio-ghibli-style-art-with-ai",
    },
};

export default function GhibliBlogLayout({ children }: { children: React.ReactNode }) {
    return children;
}
