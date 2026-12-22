import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "projects",
    description:
        "Software and interactive projects built by Ramiz Rahman across open source, developer tools, and the web.",
    alternates: {
        canonical: "https://www.ramiz.studio/projects",
    },
};

export default function ProjectsLayout({ children }: { children: React.ReactNode }) {
    return children;
}
