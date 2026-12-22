import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "music",
    description:
        "What Ramiz Rahman listens to — playlists, albums, and songs spinning on ramiz.studio.",
    alternates: {
        canonical: "https://www.ramiz.studio/music",
    },
};

export default function MusicLayout({ children }: { children: React.ReactNode }) {
    return children;
}
