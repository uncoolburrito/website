import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "music",
};

export default function MusicLayout({ children }: { children: React.ReactNode }) {
    return children;
}
