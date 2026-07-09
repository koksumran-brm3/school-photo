'use client';
import { useState, useMemo } from 'react';

interface FolderPickerProps {
  folders: string[];
  selected: string;
  onSelect: (path: string) => void;
}

export default function FolderPicker({ folders, selected, onSelect }: FolderPickerProps) {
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

  const [creating, setCreating] = useState(false);
  const [input, setInput] = useState('');

  if (creating) {
    return (
      <div>
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              const val = input.trim();
              if (val) { onSelect(val); }
              setCreating(false);
              setInput('');
            }
            if (e.key === 'Escape') {
              setCreating(false);
              setInput('');
            }
          }}
          onBlur={() => { setCreating(false); setInput(''); }}
          placeholder="พิมพ์ชื่อโฟลเดอร์ เช่น 2568/กิจกรรม"
          className="border rounded px-2 py-1 text-sm w-full focus:outline-none focus:ring-2 focus:ring-blue-500"
          autoFocus
        />
      </div>
    );
  }

  if (folders.length === 0) {
    return (
      <div>
        <input
          type="text"
          value={selected}
          onChange={e => onSelect(e.target.value)}
          placeholder="พิมพ์ชื่อโฟลเดอร์ เช่น 2568/กิจกรรม"
          className="border rounded px-2 py-1 text-sm w-full focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        {selected && <p className="text-xs text-gray-400 mt-1">โฟลเดอร์: {selected}</p>}
      </div>
    );
  }

  return (
    <div>
      <select
        value={selected}
        onChange={e => {
          const val = e.target.value;
          if (val === '__create__') { setCreating(true); return; }
          onSelect(val);
        }}
        className="border rounded px-2 py-1 text-sm w-full focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        <option value="">เลือกโฟลเดอร์</option>
        {grouped.map(([year, paths]) => (
          <optgroup key={year} label={`ปี ${year}`}>
            <option value={year}>📁 ซิงค์ทั้งปี {year}</option>
            {paths.map(p => (
              <option key={p} value={p}>{p.split('/').slice(1).join('/')}</option>
            ))}
          </optgroup>
        ))}
        <option disabled>──────────</option>
        <option value="__create__">+ สร้างโฟลเดอร์ใหม่</option>
      </select>
      {selected && <p className="text-xs text-gray-400 mt-1">โฟลเดอร์: {selected}</p>}
    </div>
  );
}
