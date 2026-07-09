'use client';
import LoginButton from '@/components/LoginButton';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';

export default function LoginPage() {
  const { user } = useAuth();
  const router = useRouter();

  if (user) {
    router.push('/admin');
    return null;
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] p-4">
      <div className="card p-8 max-w-sm w-full text-center">
        <div className="text-4xl mb-4">🏫</div>
        <h1 className="text-xl font-bold text-slate-800 mb-1">โรงเรียนบ้านโคกสำราญหินลาดพัฒนา</h1>
        <p className="text-sm text-slate-500 mb-6">เข้าสู่ระบบ Admin</p>
        <LoginButton />
        <p className="text-xs text-slate-400 mt-4">เฉพาะคุณครูที่ได้รับอนุญาต</p>
      </div>
    </div>
  );
}
