import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Oplit — Data Quality Workbench",
  description: "AI-assisted workbench to map raw client data onto the canonical Oplit model.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <main>{children}</main>
      </body>
    </html>
  );
}
