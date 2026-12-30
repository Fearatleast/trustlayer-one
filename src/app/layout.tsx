import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TrustLayer One — Verify Before You Trust",
  description:
    "AI-Powered Digital Trust & Fraud Prevention Platform for Indonesian SMEs (UMKM). Tech League 2026 (GDGoC IPB).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${plusJakartaSans.variable}`}
    >
      <body className="font-sans antialiased bg-[#F2F4F3] text-[#111816] min-h-screen">
        {children}
      </body>
    </html>
  );
}
