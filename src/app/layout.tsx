import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import type { ReactNode } from "react";

import "./globals.css";

// Self-hosted by Next at build time, so the brand typography (UI_UX_DESIGN.md §2.3)
// renders even when the machine does not have Inter installed.
const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: {
    default: "NeatSprint",
    template: "%s · NeatSprint",
  },
  description:
    "Privacy-honest agile delivery: plan the work, prove the work, respect the person.",
  applicationName: "NeatSprint",
  robots: { index: false, follow: false },
};

const themeScript = `(function(){try{var t=localStorage.getItem("neatsprint-theme");if(t==="dark"||t==="light"){document.documentElement.dataset.theme=t;}}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${sans.variable} ${mono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
