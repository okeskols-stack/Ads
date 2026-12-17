import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ads Giveaway | Join. Share. Win.",
  description: "Join the giveaway, share your personal referral link and track your entries.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
