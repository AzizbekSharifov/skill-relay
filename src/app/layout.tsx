import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Skill Relay · Seoul Builder Day",
  description: "Stuck? Pass it to someone who knows. A live board for Seoul Builder Day: post what you need, offer what you know, meet in the room.",
};

export const viewport: Viewport = { themeColor: "#f7f7f4", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body className="min-h-dvh bg-bg text-ink">{children}</body>
    </html>
  );
}
