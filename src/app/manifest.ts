import type { MetadataRoute } from "next";

/** Lets phones and desktops install the site like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Logistics CRM",
    short_name: "Logistics",
    description: "Customers, quotes, shipments and invoices in one place.",
    id: "/",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f6f4",
    theme_color: "#14251f",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
