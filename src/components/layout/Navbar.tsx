'use client';
import { useState } from 'react';
import { Bars3Icon, XMarkIcon } from '@heroicons/react/24/outline';
import { useAuth } from '@/lib/auth-context';
import { auth } from '@/lib/firebase-client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const linkClass = (active: boolean) =>
  `text-sm font-medium px-3 py-2 rounded-lg transition-colors duration-150 ${
    active ? 'bg-primary-50 text-primary-700' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
  }`;

export default function Navbar() {
  const { user, role, loading } = useAuth();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const isAdmin = role === 'admin' || role === 'super_admin';

  const navLinks = [
    { href: '/', label: 'หน้าหลัก', show: true },
    { href: '/admin', label: 'จัดการรูป', show: !!isAdmin },
    { href: '/admin/upload', label: 'อัปโหลด', show: !!isAdmin },
    { href: '/admin/settings', label: 'ตั้งค่า', show: role === 'super_admin' },
  ].filter(l => l.show);

  return (
    <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2 text-slate-800 font-semibold text-base whitespace-nowrap">
              <span className="text-xl">🏫</span>
              <span className="hidden sm:inline">โรงเรียนบ้านโคกสำราญหินลาดพัฒนา</span>
              <span className="sm:hidden">KSR Photo</span>
            </Link>
            <div className="hidden md:flex items-center gap-1">
              {navLinks.map(l => (
                <Link key={l.href} href={l.href} className={linkClass(pathname === l.href)}>
                  {l.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {loading ? (
              <div className="w-8 h-8 rounded-full skeleton" />
            ) : user ? (
              <div className="flex items-center gap-2 text-sm">
                <span className="hidden sm:inline text-slate-500">{user.displayName || user.email}</span>
                <div className="w-8 h-8 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center text-sm font-medium">
                  {(user.displayName || user.email || '?')[0].toUpperCase()}
                </div>
                <button
                  onClick={() => { auth.signOut(); window.location.href = '/'; }}
                  className="text-xs text-slate-400 hover:text-slate-600"
                >
                  ออกจากระบบ
                </button>
              </div>
            ) : (
              <Link href="/login" className={linkClass(pathname === '/login')}>เข้าสู่ระบบ</Link>
            )}

            <button onClick={() => setMenuOpen(!menuOpen)} className="md:hidden p-2 text-slate-500 hover:text-slate-700">
              {menuOpen ? <XMarkIcon className="w-5 h-5" /> : <Bars3Icon className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-slate-100 bg-white px-4 py-3 space-y-1">
          {navLinks.map(l => (
            <Link key={l.href} href={l.href} className={`block ${linkClass(pathname === l.href)}`} onClick={() => setMenuOpen(false)}>
              {l.label}
            </Link>
          ))}
        </div>
      )}
    </nav>
  );
}
