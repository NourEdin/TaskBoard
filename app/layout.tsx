import type { Metadata } from "next";
import { Nunito_Sans, Raleway } from "next/font/google";
import { NavigationProgress } from "@/app/components/navigation-progress";
import "./globals.css";

const raleway = Raleway({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-raleway",
});

const nunitoSans = Nunito_Sans({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-nunito-sans",
});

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
      <body
        className={`${raleway.variable} ${nunitoSans.variable} min-h-screen bg-background font-sans text-foreground antialiased`}
      >
        <NavigationProgress />
        {children}
      </body>
    </html>
  );
}
