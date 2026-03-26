import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Direction Engine",
  description: "Direction prioritization engine for small AI teams",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}

