import type { Metadata } from "next";
import HomeClient from "./components/home-client";

export const metadata: Metadata = {
  alternates: {
    canonical: "https://www.ramiz.studio/",
  },
};

export default function Home() {
  return <HomeClient />;
}
