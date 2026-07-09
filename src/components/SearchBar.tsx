'use client';

interface SearchBarProps {
  folders: string[];
  selectedFolder: string;
  onFolderChange: (folder: string) => void;
}

export default function SearchBar({ folders, selectedFolder, onFolderChange }: SearchBarProps) {
  const years = Array.from(new Set(folders.map(f => f.split('/')[0]).filter(Boolean))).sort((a, b) => Number(b) - Number(a));

  return (
    <div className="flex flex-wrap gap-2">
      <button
        onClick={() => onFolderChange('')}
        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
          !selectedFolder ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
        }`}
      >
        📁 ทั้งหมด
      </button>
      {years.map(y => (
        <button
          key={y}
          onClick={() => onFolderChange(selectedFolder === y ? '' : y)}
          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
            selectedFolder === y ? 'bg-primary-600 text-white border-primary-600 font-bold' : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400 font-medium'
          }`}
        >
          📁 {y}
        </button>
      ))}
      {folders.map(f => {
        const isYearSelected = selectedFolder === f.split('/')[0] && selectedFolder !== f;
        if (isYearSelected) return null;
        return (
          <button
            key={f}
            onClick={() => onFolderChange(selectedFolder === f ? '' : f)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              selectedFolder === f ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
            }`}
          >
            {f}
          </button>
        );
      })}
    </div>
  );
}
