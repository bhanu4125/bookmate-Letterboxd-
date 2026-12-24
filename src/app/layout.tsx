import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";
import { fontVariables } from "@/lib/theme/fonts";
import { ToastProvider } from "@/components/ui/Toast";
import { AppProviders } from "@/components/layout/AppProviders";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SearchShortcut } from "@/components/layout/SearchShortcut";
import { SkipLink } from "@/components/layout/SkipLink";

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
      <body className="flex min-h-screen flex-col bg-canvas antialiased">
        <SkipLink />
        <ToastProvider>
          <AppProviders>
            <Navbar />
            <div id="main-content" tabIndex={-1} className="flex flex-1 flex-col outline-none">
              {children}
            </div>
            <Footer />
            <SearchShortcut />
          </AppProviders>
        </ToastProvider>
      </body>
    </html>
  );
}
