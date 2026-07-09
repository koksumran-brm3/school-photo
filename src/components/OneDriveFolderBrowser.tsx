'use client';
import { useState, useEffect } from 'react';
import { auth } from '@/lib/firebase-client';
import { ChevronRightIcon, ChevronDownIcon } from '@heroicons/react/24/outline';

interface OneDriveFolderBrowserProps {
  selected: string[];
  onSelect: (paths: string[]) => void;
}

interface FolderNode {
  name: string;
  id: string;
}

function toNode(f: { name: string; path: string }): FolderNode {
  const rel = f.path.replace(/^SchoolPhotos\//, '');
  return { name: f.name, id: rel };
}

export default function OneDriveFolderBrowser({ selected, onSelect }: OneDriveFolderBrowserProps) {
  const [rootFolders, setRootFolders] = useState<FolderNode[] | null>(null);
  const [rootLoading, setRootLoading] = useState(true);
  const [rootError, setRootError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [childrenMap, setChildrenMap] = useState<Record<string, FolderNode[]>>({});
  const [loadingMap, setLoadingMap] = useState<Record<string, boolean>>({});

  async function fetchRoot() {
    const user = auth.currentUser;
    if (!user) { setTimeout(fetchRoot, 500); return; }
    setRootLoading(true);
    setRootError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/onedrive/list-folders?path=SchoolPhotos', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setRootFolders((data.folders || []).map(toNode));
      } else {
        setRootError(data.error || res.statusText);
        setRootFolders([]);
      }
    } catch (e: unknown) {
      setRootError((e as Error)?.message || 'Network error');
      setRootFolders([]);
    }
    setRootLoading(false);
  }

  useEffect(() => {
    let cancelled = false;
    let attempts = 0;
    function doFetch() {
      const user = auth.currentUser;
      if (!user) {
        if (attempts++ < 20) { setTimeout(doFetch, 500); return; }
        setRootError('ยังไม่ได้เข้าสู่ระบบ');
        setRootLoading(false);
        return;
      }
      user.getIdToken().then(async token => {
        if (cancelled) return;
        const res = await fetch('/api/onedrive/list-folders?path=SchoolPhotos', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (cancelled) return;
        const data = await res.json();
        if (res.ok) {
          setRootFolders((data.folders || []).map(toNode));
        } else {
          setRootError(data.error || res.statusText);
        }
        setRootLoading(false);
      }).catch(e => {
        if (!cancelled) { setRootError((e as Error)?.message || 'Auth error'); setRootLoading(false); }
      });
    }
    doFetch();
    return () => { cancelled = true; };
  }, []);

  const loadChildren = async (id: string) => {
    if (childrenMap[id] || loadingMap[id]) return;
    setLoadingMap(prev => ({ ...prev, [id]: true }));
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch(`/api/onedrive/list-folders?path=${encodeURIComponent('SchoolPhotos/' + id)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setChildrenMap(prev => ({ ...prev, [id]: (data.folders || []).map(toNode) }));
      } else {
        setChildrenMap(prev => ({ ...prev, [id]: [] }));
        console.error('[OneDriveFolderBrowser] load failed', id, data.error || res.statusText);
      }
    } catch (e: unknown) {
      setChildrenMap(prev => ({ ...prev, [id]: [] }));
      console.error('[OneDriveFolderBrowser] load failed', id, (e as Error)?.message);
    }
    setLoadingMap(prev => ({ ...prev, [id]: false }));
  };

  const toggleExpand = (id: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    if (!childrenMap[id]) loadChildren(id);
  };

  const toggleSelect = (id: string) => {
    if (selected.includes(id)) {
      onSelect(selected.filter(s => s !== id));
    } else {
      onSelect([...selected, id]);
    }
  };

  if (rootLoading) return <p className="text-xs text-slate-400">กำลังโหลดโฟลเดอร์จาก OneDrive...</p>;

  if (rootError) {
    return (
      <div>
        <p className="text-xs text-red-500 mb-2">⚠ {rootError}</p>
        <button onClick={fetchRoot} className="text-xs text-primary-600 hover:underline">ลองใหม่</button>
      </div>
    );
  }

  if (!rootFolders || rootFolders.length === 0) {
    return <p className="text-xs text-slate-400">ไม่พบโฟลเดอร์ใน OneDrive/SchoolPhotos</p>;
  }

  function renderFolder(folder: FolderNode, depth: number) {
    const kids = childrenMap[folder.id];
    const isLoading = loadingMap[folder.id];
    const isExpanded = expanded.has(folder.id);
    const isSelected = selected.includes(folder.id);
    const hasKids = kids && kids.length > 0;

    return (
      <div key={folder.id}>
        <div className="flex items-center gap-1 py-0.5">
          <button
            onClick={() => toggleExpand(folder.id)}
            className="text-slate-400 hover:text-slate-600 shrink-0"
            style={{ width: '16px', height: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            {isLoading ? (
              <span className="text-xs">⋯</span>
            ) : isExpanded ? (
              <ChevronDownIcon className="w-3.5 h-3.5" />
            ) : (
              <ChevronRightIcon className="w-3.5 h-3.5" />
            )}
          </button>
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => toggleSelect(folder.id)}
            className="rounded border-slate-300 text-primary-600 focus:ring-primary-500 shrink-0"
          />
          <span className="text-sm text-slate-700 truncate">{folder.name}</span>
        </div>
        {isExpanded && (
          <div className="ml-4">
            {isLoading && <p className="text-xs text-slate-400 py-0.5">กำลังโหลด...</p>}
            {!isLoading && hasKids && kids.map(child => renderFolder(child, depth + 1))}
            {!isLoading && !hasKids && kids !== undefined && <p className="text-xs text-slate-300 py-0.5">ไม่มีโฟลเดอร์ย่อย</p>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <p className="text-xs text-slate-400 mb-1">SchoolPhotos/</p>
      {rootFolders.map(f => renderFolder(f, 0))}
      {selected.length > 0 && (
        <p className="text-xs text-slate-400 mt-2">เลือก {selected.length} โฟลเดอร์</p>
      )}
    </div>
  );
}
