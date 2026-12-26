import type { MetadataRoute } from "next";
import { gym } from "@/data/gym";

/** Lets phones add the site to the home screen with the gym's name and logo. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: gym.name,
    short_name: gym.shortName,
    description: gym.description,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    lang: "en-IN",
    categories: ["fitness", "health", "sports"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
