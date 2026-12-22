import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "timeline",
    description:
        "Milestones, cities, and life timeline of Ramiz Rahman.",
    alternates: {
        canonical: "https://www.ramiz.studio/timeline",
    },
};

export default function TimelineLayout({ children }: { children: React.ReactNode }) {
    return children;
}
