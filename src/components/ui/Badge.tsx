interface BadgeProps {
  children: React.ReactNode;
  variant?: 'blue' | 'amber' | 'green' | 'red' | 'slate';
}

const variants = {
  blue: 'bg-blue-100 text-blue-800',
  amber: 'bg-amber-100 text-amber-800',
  green: 'bg-green-100 text-green-800',
  red: 'bg-red-100 text-red-800',
  slate: 'bg-slate-100 text-slate-700',
};

export default function Badge({ children, variant = 'blue' }: BadgeProps) {
  return <span className={`badge ${variants[variant]}`}>{children}</span>;
}
