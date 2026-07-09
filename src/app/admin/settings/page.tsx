'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/lib/auth-context';
import { db } from '@/lib/firebase-client';
import Button from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import OneDriveFolderBrowser from '@/components/OneDriveFolderBrowser';
import { CloudIcon, UserGroupIcon, ArrowTopRightOnSquareIcon, TrashIcon, CheckIcon, XMarkIcon, ArrowPathIcon } from '@heroicons/react/24/outline';

interface Admin { uid: string; email: string; displayName: string; role: string; }
interface Pending { uid: string; email: string; displayName: string; requestedAt: string; }

interface FolderSyncState { path: string; status: 'pending' | 'syncing' | 'done' | 'error'; added?: number; skipped?: number; totalFound?: number; done?: number; total?: number; }

export default function SettingsPage() {
  const { role, user } = useAuth();
  const { toast } = useToast();
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [onedriveStatus, setOnedriveStatus] = useState<'checking' | 'connected' | 'disconnected'>('checking');
  const [syncFolders, setSyncFolders] = useState<string[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [folderStates, setFolderStates] = useState<FolderSyncState[]>([]);
  const [currentProgress, setCurrentProgress] = useState<{ current: number; total: number } | null>(null);
  const [syncResult, setSyncResult] = useState<{ added: number; skipped: number; totalErrors: number; errors: string[]; folders: string[] } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    if (role !== 'super_admin') return;
    try {
      const [adminsSnap, pendingSnap] = await Promise.all([
        db.collection('admins').get(),
        db.collection('pending_admins').get(),
      ]);
      setAdmins(adminsSnap.docs.map(d => ({ uid: d.id, ...d.data() as Omit<Admin, 'uid'> })));
      setPending(pendingSnap.docs.map(d => ({ uid: d.id, ...d.data() as Omit<Pending, 'uid'> })));
    } catch (e) { console.error(e); }
    try {
      const onedriveRes = await fetch('/api/onedrive/status').then(r => r.json());
      setOnedriveStatus(onedriveRes.connected ? 'connected' : 'disconnected');
    } catch { console.error('onedrive status fetch failed'); }
  }, [role]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  if (role !== 'super_admin') {
    return <div className="text-center py-16 text-red-500">เฉพาะ Super Admin เท่านั้น</div>;
  }

  const doSync = async () => {
    if (syncFolders.length === 0) { toast('error', 'กรุณาเลือกอย่างน้อย 1 โฟลเดอร์'); return; }

    const initialStates: FolderSyncState[] = syncFolders.map(p => ({ path: p, status: 'pending' }));
    setFolderStates(initialStates);
    setCurrentProgress(null);
    setSyncResult(null);
    setSyncing(true);

    const controller = new AbortController();
    abortRef.current = controller;
    const token = await user?.getIdToken();

    const params = syncFolders.map(f => `folder=${encodeURIComponent(f)}`).join('&');

    try {
      const res = await fetch(`/api/photos/sync?${params}`, {
        signal: controller.signal,
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        toast('error', text ? `ซิงค์ไม่สำเร็จ: ${text.slice(0, 200)}` : 'ซิงค์ไม่สำเร็จ');
        setSyncing(false);
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) { toast('error', 'ไม่สามารถอ่านข้อมูลการซิงค์'); setSyncing(false); return; }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const data = JSON.parse(line);
            if (data.type === 'folder_start') {
              setFolderStates(prev => prev.map(fs => fs.path === data.folder ? { ...fs, status: 'syncing', done: 0, total: 0 } : fs));
            } else if (data.type === 'photo_progress') {
              setFolderStates(prev => prev.map(fs => fs.path === data.folder ? { ...fs, done: data.done as number, total: data.total as number } : fs));
            } else if (data.type === 'folder_done') {
              setFolderStates(prev => prev.map(fs => fs.path === data.folder ? { ...fs, status: 'done', added: data.added, skipped: data.skipped, totalFound: data.totalFound } : fs));
            } else if (data.type === 'folder_error') {
              setFolderStates(prev => prev.map(fs => fs.path === data.folder ? { ...fs, status: 'error' } : fs));
            } else if (data.type === 'done') {
              setCurrentProgress(null);
              setSyncResult({ added: data.added, skipped: data.skipped, totalErrors: data.totalErrors, errors: data.errors, folders: data.folders });
              toast('success', `เพิ่ม ${data.added} รูป, ซ้ำ ${data.skipped} รูป`);
            } else if (data.type === 'error') {
              toast('error', data.msg || 'เกิดข้อผิดพลาด');
            }
          } catch { /* skip partial line */ }
        }
      }
    } catch (e: unknown) {
      if ((e as Error)?.name === 'AbortError') { toast('info', 'ยกเลิกการซิงค์'); setFolderStates([]); }
      else { toast('error', `ซิงค์ไม่สำเร็จ: ${(e as Error)?.message || ''}`); }
    }
    setSyncing(false);
    abortRef.current = null;
    load();
  };

  const cancelSync = () => {
    abortRef.current?.abort();
  };

  const approve = async (uid: string, asSuper = false) => {
    try {
      const pendingDoc = await db.collection('pending_admins').doc(uid).get();
      if (!pendingDoc.exists) { toast('error', 'ไม่พบคำขอ'); return; }
      const data = pendingDoc.data()!;
      await Promise.all([
        db.collection('admins').doc(uid).set({
          uid: data.uid,
          email: data.email,
          displayName: data.displayName || data.email,
          role: asSuper ? 'super_admin' : 'admin',
          addedBy: 'super_admin',
          addedAt: new Date().toISOString(),
        }),
        db.collection('pending_admins').doc(uid).delete(),
      ]);
      toast('success', asSuper ? 'ตั้งเป็น Super Admin สำเร็จ' : 'อนุมัติสำเร็จ');
      load();
    } catch (e: unknown) {
      const msg = (e as Error)?.message || 'ไม่ทราบสาเหตุ';
      toast('error', `ไม่สำเร็จ: ${msg}`);
    }
  };

  const makeSuperAdmin = async (uid: string) => {
    try {
      await db.collection('admins').doc(uid).update({ role: 'super_admin' });
      toast('success', 'เลื่อนเป็น Super Admin สำเร็จ');
      load();
    } catch (e: unknown) {
      const msg = (e as Error)?.message || 'ไม่ทราบสาเหตุ';
      toast('error', `ไม่สำเร็จ: ${msg}`);
    }
  };

  const deny = async (uid: string) => {
    try {
      await db.collection('pending_admins').doc(uid).delete();
      toast('info', 'ปฏิเสธคำขอ');
      load();
    } catch (e: unknown) {
      const msg = (e as Error)?.message || 'ไม่ทราบสาเหตุ';
      toast('error', `ไม่สำเร็จ: ${msg}`);
    }
  };

  const removeAdmin = async (uid: string) => {
    await fetch(`/api/admins/${uid}`, { method: 'DELETE' });
    setAdmins(prev => prev.filter(a => a.uid !== uid));
    toast('success', 'ลบ Admin สำเร็จ');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-xl font-bold text-slate-800">ตั้งค่า</h1>

      <div className="card p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-lg bg-sky-50 text-sky-600"><CloudIcon className="w-5 h-5" /></div>
          <div>
            <h2 className="text-sm font-semibold text-slate-800">OneDrive Connection</h2>
            <p className="text-xs text-slate-500">เชื่อมต่อกับ Microsoft OneDrive เพื่อจัดเก็บรูป</p>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-600">
            สถานะ:{' '}
            {onedriveStatus === 'connected' ? '✅ เชื่อมต่อแล้ว' :
             onedriveStatus === 'checking' ? 'กำลังตรวจสอบ...' : '❌ ยังไม่ได้เชื่อมต่อ'}
          </span>
          <Button variant={onedriveStatus === 'connected' ? 'secondary' : 'primary'} size="sm" onClick={async () => {
            const res = await fetch('/api/onedrive/auth');
            const { url } = await res.json();
            window.open(url, '_blank');
          }}>
            <ArrowTopRightOnSquareIcon className="w-4 h-4" />
            {onedriveStatus === 'connected' ? 'เชื่อมต่อใหม่' : 'เชื่อมต่อ'}
          </Button>
        </div>
      </div>

      <div className="card p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600"><ArrowPathIcon className="w-5 h-5" /></div>
          <div>
            <h2 className="text-sm font-semibold text-slate-800">ซิงค์รูปจาก OneDrive</h2>
            <p className="text-xs text-slate-500">เพิ่มรูปที่ย้ายเข้า OneDrive โดยตรงมาในระบบ</p>
          </div>
        </div>
        <div className="space-y-3">
          <OneDriveFolderBrowser selected={syncFolders} onSelect={setSyncFolders} />
          <div className="flex gap-2">
            <Button variant="primary" size="sm" onClick={doSync} disabled={syncing || syncFolders.length === 0}>
              <ArrowPathIcon className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'กำลังซิงค์...' : syncFolders.length > 0 ? `ซิงค์ (${syncFolders.length} โฟลเดอร์)` : 'ซิงค์'}
            </Button>
            {syncing && (
              <Button variant="secondary" size="sm" onClick={cancelSync}>
                ยกเลิก
              </Button>
            )}
          </div>

          {folderStates.length > 0 && (
            <div className="space-y-2 text-sm">
              {folderStates.map(fs => (
                <div key={fs.path} className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm ${fs.status === 'syncing' ? 'bg-sky-50 ring-1 ring-sky-200' : 'bg-slate-50'}`}>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="shrink-0">
                      {fs.status === 'pending' && <span className="text-slate-300">◻</span>}
                      {fs.status === 'syncing' && <ArrowPathIcon className="w-4 h-4 text-sky-500 animate-spin" />}
                      {fs.status === 'done' && <span className="text-emerald-500">✅</span>}
                      {fs.status === 'error' && <span className="text-red-500">❌</span>}
                    </span>
                    <span className="truncate text-slate-700">{fs.path}</span>
                  </div>
                  {fs.status === 'syncing' && fs.total !== undefined && fs.total > 0 && (
                    <span className="shrink-0 text-xs text-slate-500 ml-2 font-medium">
                      {fs.done}/{fs.total} รูป
                    </span>
                  )}
                  {(fs.status === 'done' || fs.status === 'syncing') && (fs.added !== undefined || fs.skipped !== undefined) && fs.status !== 'syncing' && (
                    <span className="shrink-0 text-xs text-slate-500 ml-2">
                      {fs.added !== undefined && fs.skipped !== undefined && `+${fs.added} ⏭️${fs.skipped}`}
                      {fs.status === 'done' && !fs.added && !fs.skipped && '0 รูป'}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {syncResult && (
            <div className="text-sm space-y-1 p-3 bg-slate-50 rounded-lg">
              {syncResult.added > 0 && <p className="text-emerald-600">✅ เพิ่มใหม่ {syncResult.added} รูป</p>}
              {syncResult.skipped > 0 && <p className="text-slate-500">⏭️ ซ้ำ {syncResult.skipped} รูป</p>}
              {syncResult.totalErrors > 0 && (
                <div className="text-red-500 text-xs mt-1">
                  <p>⚠️ ข้อผิดพลาด {syncResult.totalErrors} รายการ{syncResult.errors.length < syncResult.totalErrors ? ` (แสดง ${syncResult.errors.length} รายการแรก)` : ''}:</p>
                  <ul className="list-disc pl-4">{syncResult.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
                </div>
              )}
              {syncResult.added === 0 && syncResult.skipped === 0 && syncResult.totalErrors === 0 && (
                <p className="text-slate-400">ไม่พบรูปภาพในโฟลเดอร์ที่เลือก</p>
              )}
            </div>
          )}
        </div>
      </div>

      {pending.length > 0 && (
        <div className="card p-5 border-amber-200 bg-amber-50/50">
          <h2 className="text-sm font-semibold text-slate-800 mb-3">
            🆕 คำขอเป็น Admin ({pending.length})
          </h2>
          <div className="space-y-2">
            {pending.map(p => (
              <div key={p.uid} className="flex items-center justify-between bg-white rounded-lg px-3 py-2 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-xs font-medium">
                    {(p.displayName || p.email)[0].toUpperCase()}
                  </div>
                  <div>
                    <p className="text-slate-700">{p.displayName || p.email}</p>
                    <p className="text-xs text-slate-400">{p.email}</p>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => approve(p.uid)} className="p-1.5 rounded-lg bg-green-50 text-green-600 hover:bg-green-100" title="อนุมัติ">
                    <CheckIcon className="w-4 h-4" />
                  </button>
                  <button onClick={() => approve(p.uid, true)} className="p-1.5 rounded-lg bg-amber-50 text-amber-600 hover:bg-amber-100" title="ตั้งเป็น Super Admin">
                    ⭐
                  </button>
                  <button onClick={() => deny(p.uid)} className="p-1.5 rounded-lg bg-red-50 text-red-500 hover:bg-red-100" title="ปฏิเสธ">
                    <XMarkIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-lg bg-primary-50 text-primary-600"><UserGroupIcon className="w-5 h-5" /></div>
          <div>
            <h2 className="text-sm font-semibold text-slate-800">Admins ปัจจุบัน</h2>
            <p className="text-xs text-slate-500">คุณครูที่ได้รับสิทธิ์แล้ว</p>
          </div>
        </div>
        <div className="space-y-2">
          {admins.map((a: Admin) => (
            <div key={a.uid} className="flex items-center justify-between py-2 px-3 bg-slate-50 rounded-lg text-sm">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center text-xs font-medium">
                  {(a.displayName || a.email)[0].toUpperCase()}
                </div>
                <div>
                  <p className="text-slate-700">{a.email}</p>
                  <p className="text-xs text-slate-400">{a.role === 'super_admin' ? 'Super Admin' : 'Admin'}</p>
                </div>
              </div>
              {a.role !== 'super_admin' && (
                <div className="flex gap-1">
                  <button onClick={() => makeSuperAdmin(a.uid)} className="text-amber-400 hover:text-amber-600 p-1" title="เลื่อนเป็น Super Admin">
                    ⭐
                  </button>
                  <button onClick={() => removeAdmin(a.uid)} className="text-red-400 hover:text-red-600 p-1">
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
          {admins.length === 0 && <p className="text-sm text-slate-400 py-4 text-center">ยังไม่มี Admin</p>}
        </div>
      </div>

      {pending.length === 0 && (
        <div className="text-center text-sm text-slate-400 py-4">
          ยังไม่มีคำขอเป็น Admin — ให้คุณครูที่ต้องการเป็น Admin เข้าสู่ระบบด้วย Google ที่หน้า Login ก่อน
        </div>
      )}
    </div>
  );
}
