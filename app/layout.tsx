import type { Metadata } from "next";
import { Cinzel, Cormorant_Garamond } from "next/font/google";
import "./globals.css";

// next/font downloads these Google Fonts at build time and serves them from
// your own site: free, fast, and no request to Google from visitors.
const display = Cinzel({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-display" });
const body = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600"], style: ["normal", "italic"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "Tarot Reading",
  description: "A free tarot reading, grounded in A.E. Waite's Pictorial Key to the Tarot.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
