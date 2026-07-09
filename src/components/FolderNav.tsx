'use client';
import { useState, useEffect } from 'react';
import { ChevronRightIcon, ChevronDownIcon } from '@heroicons/react/24/outline';

interface FolderNavProps {
  selectedFolder: string;
  onSelectFolder: (folder: string) => void;
  onSyncFolder?: (folder: string) => void;
  onDeleteFolder?: (folder: string) => void;
  onRenameFolder?: (folder: string) => void;
  folders?: string[];
  onCreateFolder?: (path: string) => void;
}

function getParentPath(path: string): string {
  const i = path.lastIndexOf('/');
  return i > 0 ? path.slice(0, i) : '';
}

export default function FolderNav({ selectedFolder, onSelectFolder, onSyncFolder, onDeleteFolder, onRenameFolder, folders: foldersProp, onCreateFolder }: FolderNavProps) {
  const [localFolders, setLocalFolders] = useState<string[]>([]);
  const folders = foldersProp !== undefined ? foldersProp : localFolders;
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (foldersProp !== undefined) {
      setLoading(false);
      return;
    }
    fetch('/api/folders')
      .then(r => r.json())
      .then(d => setLocalFolders(d.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [foldersProp]);

  const years = [...new Set(folders.map(f => f.split('/')[0]).filter(Boolean))].sort((a, b) => Number(b) - Number(a));

  const getChildren = (parentPath: string) =>
    folders.filter(f => getParentPath(f) === parentPath).sort((a, b) => a.localeCompare(b));

  const toggle = (path: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const hasChildren = (parentPath: string) => folders.some(f => getParentPath(f) === parentPath);

  function renderItem(path: string, label: string, depth: number) {
    const isSelected = selectedFolder === path;
    const isExpanded = expanded.has(path);
    const children = getChildren(path);

    return (
      <div key={path}>
        <div
          className={`flex items-center gap-1 px-3 py-1.5 cursor-pointer text-sm rounded-md transition-colors group ${
            isSelected ? 'bg-primary-100 text-primary-700 font-medium' : 'text-slate-700 hover:bg-slate-100'
          }`}
          style={{ paddingLeft: `${12 + depth * 16}px` }}
          onClick={() => onSelectFolder(path)}
        >
          {hasChildren(path) && (
            <button
              onClick={(e) => { e.stopPropagation(); toggle(path); }}
              className="text-slate-400 hover:text-slate-600"
            >
              {isExpanded ? <ChevronDownIcon className="w-3.5 h-3.5" /> : <ChevronRightIcon className="w-3.5 h-3.5" />}
            </button>
          )}
          {!hasChildren(path) && <span className="w-3.5" />}
          <span className="truncate flex-1">{label}</span>
          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
            {onRenameFolder && (
              <button onClick={(e) => { e.stopPropagation(); onRenameFolder(path); }}
                className="text-xs text-amber-500 hover:text-amber-700 px-0.5" title="เปลี่ยนชื่อ">✏️</button>
            )}
            {onDeleteFolder && (
              <button onClick={(e) => { e.stopPropagation(); onDeleteFolder(path); }}
                className="text-xs text-red-400 hover:text-red-600 px-0.5" title="ลบโฟลเดอร์">✕</button>
            )}
          </div>
        </div>
        {isExpanded && children.map(child =>
          renderItem(child, child.split('/').pop() || '', depth + 1)
        )}
      </div>
    );
  }

  const [creatingYear, setCreatingYear] = useState(false);
  const [creatingActivity, setCreatingActivity] = useState(false);
  const [yearInput, setYearInput] = useState('');
  const [activityYear, setActivityYear] = useState('');
  const [activityName, setActivityName] = useState('');

  return (
    <div className="w-64 border-r bg-gray-50 overflow-y-auto flex-shrink-0 h-full">
      <div className="p-3 border-b bg-white">
        <h2 className="text-sm font-semibold text-slate-600">📁 โฟลเดอร์</h2>
      </div>
      {onCreateFolder && (
        <div className="px-3 py-2 border-b space-y-1.5">
          <div className="flex gap-1">
            <button
              onClick={() => { setCreatingYear(!creatingYear); setCreatingActivity(false); setYearInput(''); }}
              className={`flex-1 text-xs py-1 rounded font-medium transition-colors ${creatingYear ? 'bg-primary-100 text-primary-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              ＋ ปี
            </button>
            <button
              onClick={() => { setCreatingActivity(!creatingActivity); setCreatingYear(false); setActivityYear(''); setActivityName(''); }}
              className={`flex-1 text-xs py-1 rounded font-medium transition-colors ${creatingActivity ? 'bg-primary-100 text-primary-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              ＋ กิจกรรม
            </button>
          </div>
          {creatingYear && (
            <input
              type="text"
              value={yearInput}
              onChange={e => setYearInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  const v = yearInput.trim();
                  if (v && !v.includes('/')) onCreateFolder(v);
                  setCreatingYear(false);
                  setYearInput('');
                }
                if (e.key === 'Escape') {
                  setCreatingYear(false);
                  setYearInput('');
                }
              }}
              placeholder="กรอกปี เช่น 2568"
              className="w-full px-2 py-1 text-xs border rounded focus:outline-none focus:ring-1 focus:ring-primary-500"
              aria-label="ปี พ.ศ."
              autoFocus
            />
          )}
          {creatingActivity && (
            <div className="space-y-1">
              {years.length === 0 ? (
                <p className="text-xs text-slate-400 px-1">กรุณาสร้างปีก่อน</p>
              ) : (
                <>
                  <select
                    value={activityYear}
                    onChange={e => setActivityYear(e.target.value)}
                    className="w-full px-2 py-1 text-xs border rounded focus:outline-none focus:ring-1 focus:ring-primary-500"
                    aria-label="เลือกปี"
                  >
                    <option value="">เลือกปี</option>
                    {years.map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                  {activityYear && (
                    <input
                      type="text"
                      value={activityName}
                      onChange={e => setActivityName(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          const v = activityName.trim();
                          if (v && !v.includes('/')) onCreateFolder(`${activityYear}/${v}`);
                          setCreatingActivity(false);
                          setActivityYear('');
                          setActivityName('');
                        }
                        if (e.key === 'Escape') {
                          setCreatingActivity(false);
                          setActivityYear('');
                          setActivityName('');
                        }
                      }}
                      placeholder="ชื่อกิจกรรม เช่น ทัศนศึกษา"
                      className="w-full px-2 py-1 text-xs border rounded focus:outline-none focus:ring-1 focus:ring-primary-500"
                      aria-label="ชื่อกิจกรรม"
                      autoFocus
                    />
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}
      <div className="py-2">
        {loading && <p className="text-xs text-slate-400 px-3">กำลังโหลด...</p>}
        {!loading && (
          <div
            className={`flex items-center gap-1 px-3 py-1.5 cursor-pointer text-sm rounded-md transition-colors ${
              !selectedFolder ? 'bg-primary-100 text-primary-700 font-medium' : 'text-slate-700 hover:bg-slate-100'
            }`}
            onClick={() => onSelectFolder('')}
          >
            <span className="w-3.5" />
            <span>ทั้งหมด</span>
          </div>
        )}
        {years.map(year => (
          <div key={year}>
            <div
              className={`flex items-center gap-1 px-3 py-1.5 cursor-pointer text-sm rounded-md transition-colors group ${
                selectedFolder === year ? 'bg-primary-100 text-primary-700 font-medium' : 'text-slate-700 hover:bg-slate-100'
              }`}
              style={{ paddingLeft: '12px' }}
            >
              <button
                onClick={(e) => { e.stopPropagation(); toggle(year); }}
                className="text-slate-400 hover:text-slate-600"
              >
                {expanded.has(year) ? <ChevronDownIcon className="w-3.5 h-3.5" /> : <ChevronRightIcon className="w-3.5 h-3.5" />}
              </button>
              <span className="truncate flex-1" onClick={() => onSelectFolder(year)}>{year}</span>
              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                {onSyncFolder && (
                  <button onClick={(e) => { e.stopPropagation(); onSyncFolder(year); }}
                    className="text-xs text-primary-500 hover:text-primary-700 px-0.5" title="ซิงค์ปีนี้">↻</button>
                )}
                {onRenameFolder && (
                  <button onClick={(e) => { e.stopPropagation(); onRenameFolder(year); }}
                    className="text-xs text-amber-500 hover:text-amber-700 px-0.5" title="เปลี่ยนชื่อ">✏️</button>
                )}
                {onDeleteFolder && (
                  <button onClick={(e) => { e.stopPropagation(); onDeleteFolder(year); }}
                    className="text-xs text-red-400 hover:text-red-600 px-0.5" title="ลบโฟลเดอร์">✕</button>
                )}
              </div>
            </div>
            {expanded.has(year) && getChildren(year).map(child =>
              renderItem(child, child.split('/').pop() || '', 1)
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
