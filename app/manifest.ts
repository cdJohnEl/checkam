import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CheckAm: scam checker",
    short_name: "CheckAm",
    description: "Check any message, alert or screenshot for scams, in English or Pidgin.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f2f4ef",
    theme_color: "#1e2a78",
    categories: ["utilities", "finance", "security"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Android: share a screenshot or text from WhatsApp straight into CheckAm.
    share_target: {
      action: "/share-target",
      method: "POST",
      enctype: "multipart/form-data",
      params: {
        title: "title",
        text: "text",
        url: "url",
        files: [{ name: "image", accept: ["image/jpeg", "image/png", "image/webp", "image/*"] }],
      },
    },
  } as MetadataRoute.Manifest;
}
