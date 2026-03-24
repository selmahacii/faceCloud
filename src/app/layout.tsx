import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FaceCloud - 3D Face Point Cloud Sharing",
  description: "Modern real-time 3D face point cloud platform built with TypeScript, Tailwind CSS, and shadcn/ui.",
  keywords: ["FaceCloud", "Next.js", "TypeScript", "Tailwind CSS", "shadcn/ui", "3D", "React"],
  authors: [{ name: "Selma Haci Développement" }],
  icons: {
    icon: "/favicon.ico",
  },
  openGraph: {
    title: "FaceCloud",
    description: "Real-time 3D face point cloud platform",
    url: "https://facecloud.app",
    siteName: "FaceCloud",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "FaceCloud",
    description: "Real-time 3D face point cloud platform",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
