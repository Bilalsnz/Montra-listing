import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Montra Listings — Land liquid on Elysium",
  description: "Discover listed assets and follow the journey from arrival to an open market on Elysium."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}