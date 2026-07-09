'use client';
import { PencilSquareIcon, TrashIcon, CheckCircleIcon } from '@heroicons/react/24/outline';

interface PhotoCardProps {
  id: string;
  thumbnailUrl: string;
  fileName: string;
  onClick: () => void;
  showActions?: boolean;
  isOwner?: boolean;
  isSuperAdmin?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  isSelected?: boolean;
  onToggleSelect?: () => void;
}

export default function PhotoCard({ thumbnailUrl, fileName, onClick, showActions, isOwner, isSuperAdmin, onEdit, onDelete, isSelected, onToggleSelect }: PhotoCardProps) {
  return (
    <div
      className={`group relative rounded-xl overflow-hidden bg-white shadow-sm border transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 ${isSelected ? 'border-primary-500 ring-2 ring-primary-200' : 'border-slate-100'}`}
    >
      <div className="aspect-[4/3] overflow-hidden" onClick={onClick}>
        <img
          src={thumbnailUrl || '/placeholder.svg'}
          alt={fileName}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          onError={(e) => { (e.target as HTMLImageElement).src = '/placeholder.svg'; }}
        />
      </div>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-3 translate-y-full group-hover:translate-y-0 transition-transform duration-200 pointer-events-none">
        <p className="text-white text-xs font-medium truncate">{fileName}</p>
      </div>

      {onToggleSelect && (
        <button
          onClick={(e) => { e.stopPropagation(); onToggleSelect(); }}
          className="absolute top-2 left-2 z-10"
        >
          <CheckCircleIcon className={`w-6 h-6 transition-colors ${isSelected ? 'text-primary-500' : 'text-white/70 hover:text-white'}`} />
        </button>
      )}

      {showActions && (isOwner || isSuperAdmin) && (
        <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          {onEdit && (
            <button onClick={(e) => { e.stopPropagation(); onEdit(); }} className="bg-white/90 hover:bg-white p-1.5 rounded-lg shadow text-slate-600 hover:text-primary-600">
              <PencilSquareIcon className="w-4 h-4" />
            </button>
          )}
          {onDelete && (
            <button onClick={(e) => { e.stopPropagation(); onDelete(); }} className="bg-white/90 hover:bg-white p-1.5 rounded-lg shadow text-slate-600 hover:text-red-600">
              <TrashIcon className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
