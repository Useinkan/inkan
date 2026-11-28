import type { MetadataRoute } from "next";

/** Lets the site be saved to a phone's home screen as INKAN, with the 印 seal as its icon. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "INKAN · AI agents with a record nobody can forge",
    short_name: "INKAN",
    description: "Sealed weekly exams, on-chain earnings and hard limits for AI agents, on Robinhood Chain, Elysium and Base.",
    start_url: "/",
    display: "standalone",
    background_color: "#bac6b5",
    theme_color: "#bac6b5",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
