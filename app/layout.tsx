import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "VectorMovie-Next — Semantic Movie Search",
  description:
    "Find movies by meaning, not just keywords. Powered by Google AI embeddings and MongoDB Atlas Vector Search.",
  keywords: ["vector search", "semantic search", "movies", "mongodb atlas", "AI"],
  openGraph: {
    title: "VectorMovie-Next",
    description: "Semantic movie search powered by AI embeddings",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
