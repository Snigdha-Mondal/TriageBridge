import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TriageBridge — Emergency Medication Reconciliation & Handoff",
  description:
    "Ephemeral multimodal bridge turning pill-bottle photos, notes, and voice memos into verified ER triage cards and HL7 FHIR R4 bundles.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
