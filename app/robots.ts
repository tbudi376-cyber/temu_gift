import type { MetadataRoute } from "next";
import { getPrivateDisallowPaths, getSiteUrl } from "@/lib/site-config";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [...getPrivateDisallowPaths()],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
