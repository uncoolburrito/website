import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "work",
    description:
        "Work experience of Ramiz Rahman — Director, CodeDay Labs at CodeDay, leading mentored open-source internships, and previously Head of Product at Edudigm.",
    alternates: {
        canonical: "https://www.ramiz.studio/work",
    },
};

export default function WorkLayout({ children }: { children: React.ReactNode }) {
    return children;
}
