import type { Metadata } from 'next';
import './globals.css';
import AppLayout from '@/components/layout/AppLayout';

export const metadata: Metadata = {
  title: 'School Photo KSR',
  description: 'ระบบจัดการรูปถ่ายโรงเรียนบ้านโคกสำราญหินลาดพัฒนา',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body className="min-h-screen bg-slate-50">
        <AppLayout>{children}</AppLayout>
      </body>
    </html>
  );
}
