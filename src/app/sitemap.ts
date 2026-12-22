import type { MetadataRoute } from "next";

const BASE_URL = "https://www.ramiz.studio";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${BASE_URL}/`, priority: 1 },
    { url: `${BASE_URL}/work`, priority: 0.9 },
    { url: `${BASE_URL}/blogs`, priority: 0.8 },
    { url: `${BASE_URL}/blogs/studio-ghibli-style-art-with-ai`, priority: 0.7 },
    { url: `${BASE_URL}/projects`, priority: 0.8 },
    { url: `${BASE_URL}/music`, priority: 0.7 },
    { url: `${BASE_URL}/timeline`, priority: 0.7 },
    { url: `${BASE_URL}/side-quests`, priority: 0.6 },
  ];
}
