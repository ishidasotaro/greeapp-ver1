import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "合唱団アプリ",
    short_name: "合唱団",
    description: "合唱団の予定・出欠・AD管理",
    start_url: "/",
    display: "standalone",
    background_color: "#faf8f5",
    theme_color: "#3730a3",
    lang: "ja",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
