import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BerkasKu — Dokumen Keluarga & Pengingat",
    short_name: "BerkasKu",
    description:
      "Simpan dokumen keluarga (KTP, SIM, STNK, Paklaring, Sertifikat) dalam format Foto atau PDF dan diingatkan sebelum masa berlakunya habis.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f1f5f9",
    theme_color: "#2563eb",
    icons: [
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
