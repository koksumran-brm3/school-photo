'use client';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { db } from '@/lib/firebase-client';

export default function AdminGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, isAdmin } = useAuth();
  const recorded = useRef(false);
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  useEffect(() => {
    if (user && !loading && !recorded.current) {
      recorded.current = true;
      if (isAdmin) {
        db.collection('pending_admins').doc(user.uid).delete().catch(() => {});
      } else {
        setStatus('sending');
        db.collection('pending_admins').doc(user.uid).set({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || '',
          requestedAt: new Date().toISOString(),
        }).then(() => setStatus('sent'))
        .catch((e) => { console.error(e); setStatus('error'); });
      }
    }
  }, [user, loading, isAdmin]);

  if (loading) return <div className="flex justify-center p-12"><div className="animate-spin h-8 w-8 border-4 border-primary-500 rounded-full border-t-transparent" /></div>;
  if (!user) return <div className="text-center p-12 text-slate-600">กรุณาเข้าสู่ระบบก่อน</div>;
  if (!isAdmin) return (
    <div className="text-center py-16 px-4">
      <div className="max-w-sm mx-auto space-y-4">
        <div className="text-4xl">👋</div>
        <h2 className="text-xl font-semibold text-slate-800">ยินดีต้อนรับ</h2>
        <p className="text-sm text-slate-500">
          ขณะนี้คุณยังไม่ได้รับสิทธิ์เป็น Admin<br />
          กรุณาแจ้ง Super Admin เพื่ออนุมัติ
        </p>
        <p className="text-xs text-slate-400 bg-slate-50 rounded-lg p-3">
          {user.displayName || ''}<br/>{user.email}
        </p>

        <div className="text-xs space-y-2">
          {status === 'sending' && <p className="text-amber-500">กำลังส่งคำขอ...</p>}
          {status === 'sent' && <p className="text-green-500">✅ ส่งคำขอเรียบร้อยแล้ว</p>}
          {status === 'error' && (
            <div>
              <p className="text-red-500 mb-2">⚠️ ส่งคำขอไม่สำเร็จ</p>
              <button onClick={() => {
                setStatus('sending');
                db.collection('pending_admins').doc(user.uid).set({
                  uid: user.uid, email: user.email,
                  displayName: user.displayName || '',
                  requestedAt: new Date().toISOString(),
                }).then(() => setStatus('sent')).catch(() => setStatus('error'));
              }} className="px-3 py-1 bg-primary-500 text-white rounded-lg text-xs hover:bg-primary-600">
                ส่งอีกครั้ง
              </button>
            </div>
          )}
          {status === 'idle' && <p className="text-slate-300">กำลังเตรียมส่งคำขอ...</p>}
        </div>
      </div>
    </div>
  );

  return <>{children}</>;
}
