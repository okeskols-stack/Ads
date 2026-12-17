import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AdsUp | Join. Share. Win.",
  description: "Join AdsUp, share your personal referral link and track your giveaway activity.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
