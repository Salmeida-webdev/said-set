import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Said & Set | Reuniões, decisões e ações",
  description: "Transforme reuniões de projeto em decisões claras e ações acompanháveis.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="antialiased">{children}</body>
    </html>
  );
}
