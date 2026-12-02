import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import "./orvya-tokens.css";
import { Toaster } from "@/components/ui/toaster";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  title: "ORVYA VECTORIZER - Vetorização com IA",
  description: "Sistema profissional de vetorização com IA. Converta imagens em vetores editáveis, separe elementos por camadas, detecte fontes.",
  keywords: ["ORVYA", "vetorização", "IA", "SVG", "CorelDRAW", "Illustrator"],
  authors: [{ name: "ORVYA Technologies" }],
  openGraph: {
    title: "ORVYA VECTORIZER",
    description: "Sistema profissional de vetorização com IA",
    siteName: "ORVYA",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "ORVYA VECTORIZER",
    description: "Sistema profissional de vetorização com IA",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} antialiased`}
        style={{
          fontFamily: 'var(--orvya-font-sans)',
          backgroundColor: 'var(--orvya-bg-primary)',
          color: 'var(--orvya-text-primary)',
        }}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
