import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { Inter, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { Analytics } from "@vercel/analytics/next";
import { MaterialSymbolsLoader } from "@/components/dashboard/material-symbols-loader";
import "./globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SiteWatcher - Monitorización de sitios web",
  description:
    "Dashboard de monitorización de disponibilidad de sitios web en las últimas 24 horas.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <ClerkProvider>
      <html
        lang="es"
        className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
      >
        <head>
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        </head>
        <body className="min-h-full flex flex-col">
          {children}
          <Toaster richColors position="bottom-right" />
          <Analytics />
          <MaterialSymbolsLoader />
        </body>
      </html>
    </ClerkProvider>
  );
}
