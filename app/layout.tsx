import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Motel Connect — Vetted Motel Manager Recruitment",
  description:
    "A private Australian motel network. Owners browse manager profiles and hire directly.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-[#07140f] font-sans text-white">
        {children}
      </body>
    </html>
  );
}
