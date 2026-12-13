import type { Metadata } from "next";
import { Inter, Noto_Sans_Bengali } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const bengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  variable: "--font-bengali",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "BhashaGuard AI - Bangla Abusive Content Detection",
    template: "%s | BhashaGuard AI",
  },
  description:
    "Explainable Bangla abusive content detection with a fine-tuned ELECTRA model, regional dialect analysis and research metrics from the BIDWESH dataset.",
  keywords: [
    "Bangla",
    "abusive content detection",
    "ELECTRA",
    "explainable AI",
    "BIDWESH",
    "NLP",
    "Bangladesh",
  ],
  openGraph: {
    title: "BhashaGuard AI",
    description:
      "Explainable Bangla abusive content detection with dialect analysis and research metrics.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${bengali.variable}`}>
      <body className="min-h-screen bg-navy-950 font-sans text-slate-200">
        <div className="pointer-events-none fixed inset-x-0 top-0 h-[520px] bg-hero-glow" />
        <SiteHeader />
        <main className="relative z-10">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
