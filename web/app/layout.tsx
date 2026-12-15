import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Note Board",
  description: "Share notes, organise ideas and keep track of reminders.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
