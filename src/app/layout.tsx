import type { Metadata } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import { OfflineBanner } from "@/components/offline-banner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Police des titres (logo, "Sign in"...) : chaleureuse et confiante.
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  // Taille optique + largeur : les grands titres ont un dessin plus "affiche".
  axes: ["opsz", "wdth"],
});

export const metadata: Metadata = {
  title: { default: "Tomes Club", template: "%s · Tomes Club" },
  description: "Tomes Club — Motivate, Activate, Develop",
  // Signature des développeurs (balises <meta name="author"> / "creator" lues par les moteurs de recherche)
  authors: [
    { name: "TwinsDev", url: "https://twinsdev.ucan-mih.com" },
    { name: "RAZAFIMAMONJY Faneva Loic" },
    { name: "RAZAFIMAMONJY Fahendrena Marco" },
  ],
  creator: "TwinsDev",
  publisher: "Personal English Coaching with Rindra – Tomes Club",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${bricolage.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <OfflineBanner />
      </body>
    </html>
  );
}
