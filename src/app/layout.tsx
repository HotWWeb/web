import type { Metadata, Viewport } from "next";
import { Alegreya, Alegreya_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import "./globals.css";

// Both faces cover the accented letters needed for Sanskrit, Pali and pinyin names.
const display = Alegreya({ subsets: ["latin", "latin-ext"], weight: ["700"], variable: "--font-display" });
const text = Alegreya_Sans({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "700"], variable: "--font-text" });

export const metadata: Metadata = {
  title: "History of the World",
  description: "An interactive timeline of the world's religions and beliefs, starting with Catholicism from Creation to the early Church.",
};

// The page runs to the edges of a phone, and its styles keep clear of the notch.
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#171214" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" className={`${display.variable} ${text.variable}`}>
      <body>
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
