import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "UP's Fine Dinning | Kaduna",
  description: "Discover the menu, reserve a table, explore events and enjoy rewards at UP's Fine Dinning.",
  applicationName: "UP's Fine Dinning",
  viewport: { width: "device-width", initialScale: 1, maximumScale: 1 },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
