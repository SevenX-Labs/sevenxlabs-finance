import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SevenX Finance & Workspace",
    short_name: "SevenX",
    description:
      "SevenX Labs executive finance tracker and all-in-one agency workspace.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f8fa",
    theme_color: "#09090b",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
