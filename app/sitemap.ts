import type { MetadataRoute } from "next";
import { getMarketingSitemapPaths, getSiteUrl } from "@/lib/site-config";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const lastModified = new Date();

  return getMarketingSitemapPaths().map((path) => {
    const isHome = path === "/";
    const isDemo = path.startsWith("/demo/");

    return {
      url: `${siteUrl}${path}`,
      lastModified,
      changeFrequency: isHome ? "weekly" : "monthly",
      priority: isHome ? 1 : isDemo ? 0.8 : 0.4,
    };
  });
}
