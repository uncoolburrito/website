import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "side quests",
    description:
        "Experiments, hobbies, and side quests by Ramiz Rahman outside his main work.",
    alternates: {
        canonical: "https://www.ramiz.studio/side-quests",
    },
};

export default function SideQuestsLayout({ children }: { children: React.ReactNode }) {
    return children;
}
