import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";
import StorageWarning from '@/components/StorageWarning';


const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
});


export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR">
      <body className={inter.className}>
        <Providers>{children}</Providers>
        <StorageWarning />
      </body>
    </html>
  );
}