import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Oswald } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";

const plex = IBM_Plex_Sans({ variable: "--font-plex", subsets: ["latin"], weight: ["400", "500", "600"] });
const oswald = Oswald({ variable: "--font-oswald", subsets: ["latin"], weight: ["500", "600"] });

export const metadata: Metadata = {
  title: { default: "Pruvia CRM", template: "%s · Pruvia CRM" },
  description: "Leads, follow-ups and site visits for real-estate agencies",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = { themeColor: "#0c93e7", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The theme choice lives in a cookie so the first paint is already right (no flash).
  const theme = (await cookies()).get("theme")?.value;
  return (
    <html lang="en" data-theme={theme === "dark" || theme === "light" ? theme : undefined} className={`${plex.variable} ${oswald.variable}`}>
      <body>{children}</body>
    </html>
  );
}
