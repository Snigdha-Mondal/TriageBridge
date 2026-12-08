import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const diatypeMonoSubstitute = localFont({
  src: [
    {
      path: "./fonts/jetbrains-mono-400.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/jetbrains-mono-500.woff2",
      weight: "500",
      style: "normal",
    },
  ],
  variable: "--font-mono-loaded",
  display: "swap",
});

const untitledSerifSubstitute = localFont({
  src: "./fonts/newsreader-400.woff2",
  weight: "400",
  style: "normal",
  variable: "--font-serif-loaded",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TriageBridge — Editorial Emergency Medication Reconciliation",
  description:
    "Ephemeral multimodal bridge turning pill-bottle photos, discharge papers, and voice memos into verified ER triage cards and HL7 FHIR R4 bundles.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${diatypeMonoSubstitute.variable} ${untitledSerifSubstitute.variable}`}
    >
      <body className="min-h-screen bg-parchment font-mono text-off-black antialiased selection:bg-periwinkle-mist selection:text-off-black">
        {children}
      </body>
    </html>
  );
}
