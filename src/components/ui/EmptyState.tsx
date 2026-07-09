import { PhotoIcon } from '@heroicons/react/24/outline';
import Button from './Button';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
}

export default function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="text-slate-300 mb-4">
        {icon || <PhotoIcon className="w-16 h-16" />}
      </div>
      <h3 className="text-lg font-medium text-slate-600 mb-1">{title}</h3>
      {description && <p className="text-sm text-slate-400 mb-4">{description}</p>}
      {action && <Button variant="primary" size="md" onClick={action.onClick}>{action.label}</Button>}
    </div>
  );
}
