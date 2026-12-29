import type { MetadataRoute } from "next";

/** Lets a phone add the site to its home screen and open it without the browser around it. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "History of the World",
    short_name: "History",
    description: "An interactive timeline of the world's religions and beliefs.",
    start_url: "/",
    display: "standalone",
    background_color: "#171214",
    theme_color: "#171214",
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png" }],
  };
}
