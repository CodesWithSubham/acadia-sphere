import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "AcadiaSphere", template: "%s · AcadiaSphere" },
  description:
    "Academic support, assessments, grievances and placement readiness for Bengal Institute of Technology.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
