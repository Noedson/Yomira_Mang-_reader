import { BarraNavegacao } from "@/componentes/BarraNavegacao";
import { Suspense } from "react";
import type { Metadata } from "next";
import { Fraunces, Manrope } from "next/font/google";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Yomira",
    template: "%s | Yomira",
  },
  description: "Mil histórias. Infinitos mundos.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${manrope.variable} ${fraunces.variable}`}
    >
      <body className="min-h-screen bg-fundo text-texto-principal antialiased">
        <Suspense fallback={<div className="h-16 border-b border-borda-sutil bg-fundo" />}>
          <BarraNavegacao />
        </Suspense>
        {children}
      </body>
    </html>
  );
}