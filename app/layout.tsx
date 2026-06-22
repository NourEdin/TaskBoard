import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RTG Task Board",
  description: "Unified task board for RTG engineers",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
