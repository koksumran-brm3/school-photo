'use client';
import { useState } from 'react';

interface FolderTreeProps {
  folders: string[];
  selected: string;
  onSelect: (folder: string) => void;
  onCreateNew?: (name: string) => void;
}

export default function FolderTree({ folders, selected, onSelect, onCreateNew }: FolderTreeProps) {
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [search, setSearch] = useState('');

  const filtered = folders.filter(f => f.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <input
        type="text"
        placeholder="ค้นหาโฟลเดอร์..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="border rounded px-2 py-1 text-sm w-full mb-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
      <select
        value={selected}
        onChange={(e) => onSelect(e.target.value)}
        className="border rounded px-2 py-1 text-sm w-full mb-2"
        size={4}
      >
        <option value="">(ไม่มีโฟลเดอร์)</option>
        {filtered.map(f => <option key={f} value={f}>{f}</option>)}
      </select>
      {onCreateNew && (
        <>
          {!showNew ? (
            <button onClick={() => setShowNew(true)} className="text-blue-600 text-sm hover:underline">
              + สร้างโฟลเดอร์ใหม่
            </button>
          ) : (
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="ชื่อโฟลเดอร์ (เช่น 2026/กิจกรรม)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="border rounded px-2 py-1 text-sm flex-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
                autoFocus
              />
              <button onClick={() => { if (newName.trim()) { onCreateNew(newName.trim()); setNewName(''); setShowNew(false); } }} className="bg-blue-600 text-white px-2 py-1 rounded text-sm hover:bg-blue-700">
                เพิ่ม
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
