import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/prototype", "/world-test"],
    },
    sitemap: "https://www.ramiz.studio/sitemap.xml",
  };
}
