import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";

export const metadata = {
  title: "BriefReady — Evidence-Based Project Requirement Analyzer",
  description:
    "Convert incomplete project requests into structured, evidence-based project briefs.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <body className="font-sans antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
