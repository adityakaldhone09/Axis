import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Axis", short_name: "Axis", start_url: "/dashboard", display: "standalone",
    background_color: "#090A0D", theme_color: "#4A75F5",
    icons: [
      { src: "/axis-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/axis-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
