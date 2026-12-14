import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";
import { fontVariables } from "@/lib/theme/fonts";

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
    <html lang="en" className={fontVariables}>
      <body className="min-h-screen bg-canvas antialiased">{children}</body>
    </html>
  );
}
