import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "local-search: a local browser API for agents",
    short_name: "local-search",
    description: "Let agents search, read pages, extract data and use signed-in sites through a Chrome profile on your machine.",
    start_url: "/",
    id: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f4f4f0",
    theme_color: "#111210",
    categories: ["developer tools", "productivity", "utilities"],
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
