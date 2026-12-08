import type { Metadata } from 'next';
import './globals.css';
import Navbar from '@/components/Navbar';

export const metadata: Metadata = {
  title: 'ShipBondhu — বিশ্বস্ত লোকাল সার্ভিস মার্কেটপ্লেস',
  description: 'আপনার এলাকার যাচাইকৃত ইলেকট্রিশিয়ান, প্লাম্বার ও হোম সার্ভিস প্রোভাইডার খুঁজুন।',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="bn">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <Navbar />
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}