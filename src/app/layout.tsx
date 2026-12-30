import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, IBM_Plex_Sans, Oswald } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";

const plex = IBM_Plex_Sans({ variable: "--font-plex", subsets: ["latin"], weight: ["400", "500", "600"] });
const oswald = Oswald({ variable: "--font-oswald", subsets: ["latin"], weight: ["500", "600"] });
const cormorant = Cormorant_Garamond({ variable: "--font-cormorant", subsets: ["latin"], weight: ["500", "600", "700"] });

export const metadata: Metadata = {
  title: { default: "Provia CRM", template: "%s · Provia CRM" },
  description: "Leads, follow-ups and site visits for real-estate agencies",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = { themeColor: "#0d0d0d", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The theme choice lives in a cookie so the first paint is already right (no flash).
  const theme = (await cookies()).get("theme")?.value;
  return (
    <html lang="en" data-theme={theme === "dark" || theme === "light" ? theme : undefined} className={`${plex.variable} ${oswald.variable} ${cormorant.variable}`}>
      <body>{children}</body>
    </html>
  );
}
