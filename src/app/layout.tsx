import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Bookmate",
    template: "%s | Bookmate",
  },
  description:
    "Bookmate — a social book cataloging, diary logging, and discovery app.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#14181C] antialiased">{children}</body>
    </html>
  );
}
