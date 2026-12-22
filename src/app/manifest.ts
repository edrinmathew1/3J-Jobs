import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "3J Infotech Careers",
    short_name: "3J Jobs",
    description:
      "Explore open roles at 3J Infotech Solutions, read job descriptions, and apply in minutes.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    theme_color: "#1d4ed8",
    background_color: "#ffffff",
    categories: ["business", "productivity"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    screenshots: [
      {
        src: "/screenshots/mobile-home.png",
        sizes: "390x844",
        type: "image/png",
        form_factor: "narrow",
        label: "3J Infotech Careers mobile home and job search",
      },
      {
        src: "/screenshots/desktop-jobs.png",
        sizes: "1280x720",
        type: "image/png",
        form_factor: "wide",
        label: "3J Infotech Careers desktop open positions",
      },
    ],
  };
}
