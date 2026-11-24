import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/contribute"],
        disallow: ["/account", "/admin", "/receipt", "/api", "/auth", "/login"],
      },
    ],
  };
}
