'use client';
import { useState, useMemo } from 'react';

interface FolderMultiPickerProps {
  folders: string[];
  selected: string[];
  onSelect: (paths: string[]) => void;
}

export default function FolderMultiPicker({ folders, selected, onSelect }: FolderMultiPickerProps) {
  const grouped = useMemo(() => {
    const map = new Map<string, string[]>();
    folders.forEach(f => {
      const parts = f.split('/');
      if (parts.length >= 2) {
        const year = parts[0];
        if (!map.has(year)) map.set(year, []);
        map.get(year)!.push(f);
      }
    });
    return Array.from(map.entries()).sort(([a], [b]) => Number(b) - Number(a));
  }, [folders]);

  const yearSelected = (year: string) => {
    const yearPaths = grouped.find(([y]) => y === year)?.[1] || [];
    return yearPaths.length > 0 && yearPaths.every(p => selected.includes(p));
  };

  const yearPartial = (year: string) => {
    const yearPaths = grouped.find(([y]) => y === year)?.[1] || [];
    if (yearPaths.length === 0) return false;
    const count = yearPaths.filter(p => selected.includes(p)).length;
    return count > 0 && count < yearPaths.length;
  };

  const toggleYear = (year: string) => {
    const yearPaths = grouped.find(([y]) => y === year)?.[1] || [];
    const allSelected = yearPaths.every(p => selected.includes(p));
    if (allSelected) {
      onSelect(selected.filter(s => !yearPaths.includes(s)));
    } else {
      const existing = selected.filter(s => !yearPaths.includes(s));
      onSelect([...existing, ...yearPaths]);
    }
  };

  const togglePath = (path: string) => {
    if (selected.includes(path)) {
      onSelect(selected.filter(s => s !== path));
    } else {
      onSelect([...selected, path]);
    }
  };

  const [creating, setCreating] = useState(false);
  const [input, setInput] = useState('');

  const confirmCustom = () => {
    const val = input.trim();
    if (val && !selected.includes(val)) {
      onSelect([...selected, val]);
    }
    setCreating(false);
    setInput('');
  };

  if (folders.length === 0) {
    return (
      <div>
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          onBlur={() => { if (input.trim()) onSelect([input.trim()]); }}
          placeholder="พิมพ์ชื่อโฟลเดอร์ เช่น 2568/กิจกรรม"
          className="border rounded px-2 py-1 text-sm w-full focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {grouped.map(([year, paths]) => (
        <div key={year} className="border rounded-lg p-3 bg-white">
          <label className="flex items-center gap-2 cursor-pointer text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={yearSelected(year)}
              ref={el => { if (el) el.indeterminate = yearPartial(year); }}
              onChange={() => toggleYear(year)}
              className="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
            />
            ปี {year}
          </label>
          <div className="ml-5 mt-1 space-y-1">
            {paths.map(p => (
              <label key={p} className="flex items-center gap-2 cursor-pointer text-sm text-slate-600 hover:text-slate-800">
                <input
                  type="checkbox"
                  checked={selected.includes(p)}
                  onChange={() => togglePath(p)}
                  className="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                />
                {p.split('/').slice(1).join('/')}
              </label>
            ))}
          </div>
        </div>
      ))}

      {creating ? (
        <div className="flex gap-2 items-center">
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') confirmCustom(); if (e.key === 'Escape') { setCreating(false); setInput(''); } }}
            placeholder="พิมพ์ชื่อโฟลเดอร์ เช่น 2568/กิจกรรม"
            className="flex-1 border rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            autoFocus
          />
          <button onClick={confirmCustom} className="text-xs text-primary-600 font-medium hover:underline">ยืนยัน</button>
          <button onClick={() => { setCreating(false); setInput(''); }} className="text-xs text-slate-400 hover:underline">ยกเลิก</button>
        </div>
      ) : (
        <button
          onClick={() => setCreating(true)}
          className="text-xs text-primary-600 font-medium hover:underline"
        >
          + ระบุโฟลเดอร์เอง
        </button>
      )}

      {selected.length > 0 && (
        <p className="text-xs text-slate-400">เลือก {selected.length} โฟลเดอร์</p>
      )}
    </div>
  );
}
