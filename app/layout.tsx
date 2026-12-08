import type { Metadata } from 'next';
import './globals.css';
import Navbar from '@/components/Navbar';

export const metadata: Metadata = {
  title: {
    default: 'ShipBondhu — আপনার এলাকার সাহায্য, হাতের কাছেই',
    template: '%s | ShipBondhu',
  },
  description: 'আপনার এলাকার সার্ভিস প্রোভাইডার খুঁজুন, কাজের রিকোয়েস্ট দিন এবং নিজের পছন্দে উপযুক্ত মানুষ বেছে নিন।',
  applicationName: 'ShipBondhu',
  keywords: ['ShipBondhu', 'local services', 'Gazipur', 'service provider', 'বাংলাদেশ'],
  openGraph: {
    title: 'ShipBondhu — আপনার এলাকার সাহায্য, হাতের কাছেই',
    description: 'কাজের কথা জানান, এলাকার প্রোভাইডারদের অফার পান, নিজের পছন্দে বেছে নিন।',
    type: 'website',
    locale: 'bn_BD',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn">
      <body className="min-h-screen bg-[#f7faf9] text-slate-900 antialiased">
        <Navbar />
        <main className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 sm:py-9 lg:px-8">{children}</main>
        <footer className="mt-12 border-t border-slate-200/80 bg-white/70">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-7 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <span className="font-bold tracking-tight text-slate-700">ShipBondhu<span className="text-emerald-700">.</span> <span className="font-normal text-slate-400">Local help, closer.</span></span>
            <span>গাজীপুর থেকে শুরু, মানুষের প্রয়োজনে মানুষের পাশে।</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
