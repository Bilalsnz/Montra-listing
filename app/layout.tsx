import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Montra Listings — Independent Status & Verification",
  description: "An independent, evidence-led status and readiness platform for assets entering the Montra ecosystem on Elysium."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
