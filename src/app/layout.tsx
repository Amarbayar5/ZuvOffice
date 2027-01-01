import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "@fontsource-variable/onest";
import "./globals.css";
import { Toaster } from "sonner";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: {
    default: "ЗӨВ ОФФИС — Боловсролын төв | ZUV OFFICE EDUCATION CENTER",
    template: "%s | ЗӨВ ОФФИС",
  },
  description:
    "ЗӨВ ОФФИС боловсролын төв — Хүүхэд, залуусын ирээдүйн төлөө хамтдаа хичээцгээе. Цэцэрлэг сум, Архангай. Англи хэл, математик, программчлал, ЭЕШ-ийн бэлтгэл.",
  keywords: ["ЗӨВ ОФФИС", "ZUV OFFICE", "Цэцэрлэг", "Архангай", "сургалтын төв", "IELTS", "математик", "программчлал"],
  applicationName: "ZUV OFFICE EMS",
  authors: [{ name: "ZUV OFFICE EDUCATION CENTER" }],
  openGraph: {
    title: "ЗӨВ ОФФИС — Боловсролын төв",
    description: "Хүүхэд, залуусын ирээдүйн төлөө хамтдаа хичээцгээе.",
    type: "website",
    locale: "mn_MN",
    siteName: "ЗӨВ ОФФИС",
    images: ["/brand/cover.jpg"],
  },
  icons: {
    icon: [{ url: "/brand/logo-mark.png", type: "image/png" }],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#063E30",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mn">
      <body>
        {children}
        <Toaster
          position="top-right"
          richColors
          closeButton
          toastOptions={{
            style: {
              borderRadius: "14px",
              fontFamily: "var(--font-sans)",
            },
          }}
        />
      </body>
    </html>
  );
}
