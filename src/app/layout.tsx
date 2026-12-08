import type { Metadata } from "next";
import { JetBrains_Mono, Newsreader } from "next/font/google";
import "./globals.css";

const diatypeMonoSubstitute = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono-loaded",
  display: "swap",
});

const untitledSerifSubstitute = Newsreader({
  subsets: ["latin"],
  weight: ["400"],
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
