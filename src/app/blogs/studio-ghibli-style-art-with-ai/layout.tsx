import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Studio Ghibli Style Art with AI",
};

export default function GhibliBlogLayout({ children }: { children: React.ReactNode }) {
    return children;
}
