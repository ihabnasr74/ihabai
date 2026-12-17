import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'IHAB AI — المساعد الشخصي الذكي',
  description:
    'مساعدك الشخصي الذكي بالعامية المصرية: محادثات فورية، صوت مباشر، ذاكرة طويلة المدى، تحليل ملفات، ونظام وكيل ذكي.',
  openGraph: {
    title: 'IHAB AI — المساعد الشخصي الذكي',
    description:
      'مساعدك الشخصي الذكي بالعامية المصرية: محادثات فورية، صوت مباشر، ذاكرة طويلة المدى، تحليل ملفات، ونظام وكيل ذكي.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'IHAB AI — المساعد الشخصي الذكي',
    description:
      'مساعدك الشخصي الذكي بالعامية المصرية: محادثات فورية، صوت مباشر، ذاكرة طويلة المدى، تحليل ملفات، ونظام وكيل ذكي.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className="dark">
      <body
        suppressHydrationWarning
        className="bg-[#060714] text-[#F5F7FF] min-h-screen antialiased selection:bg-[#8B5CF6]/35 selection:text-[#F5F7FF]"
      >
        {children}
      </body>
    </html>
  );
}
