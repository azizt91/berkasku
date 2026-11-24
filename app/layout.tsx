import type { Metadata, Viewport } from "next";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import AuthGate from "@/components/AuthGate";

export const metadata: Metadata = {
  title: "BerkasKu — Semua Berkas Keluarga, Satu Tempat",
  description:
    "BerkasKu: simpan dokumen keluarga (KTP, SIM, STNK, Paklaring, Sertifikat) dan diingatkan sebelum masa berlakunya habis.",
  applicationName: "BerkasKu",
  appleWebApp: {
    capable: true,
    title: "BerkasKu",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2563eb",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen">
        <StoreProvider>
          <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-slate-100 shadow-sm sm:border-x sm:border-slate-200">
            <AuthGate>{children}</AuthGate>
          </div>
        </StoreProvider>
      </body>
    </html>
  );
}
