import type { Metadata } from 'next';
import { IBM_Plex_Sans, Sora } from 'next/font/google';
import './globals.css';

const sora = Sora({
   subsets: ['latin'],
   weight: ['400', '500', '600', '700'],
   variable: '--font-display',
   display: 'swap',
});

const plex = IBM_Plex_Sans({
   subsets: ['latin'],
   weight: ['400', '500', '600'],
   variable: '--font-body',
   display: 'swap',
});

export const metadata: Metadata = {
   title: 'TYCN | Deposit once. Trade anything.',
   description:
      'Deposit once and trade stocks, crypto, real estate, commodities, indices, and prediction markets with one click.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
   return (
      <html lang="en" className={`${sora.variable} ${plex.variable}`}>
         <body>{children}</body>
      </html>
   );
}
