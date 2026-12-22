import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface BackButtonProps {
  onClick: () => void;
  label?: string;
  className?: string;
}

export const BackButton: React.FC<BackButtonProps> = ({
  onClick,
  label = 'Rudi',
  className = '',
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`min-h-[40px] px-3.5 bg-[#D4AF37] hover:bg-[#e5c352] active:scale-[0.97] text-[#0d0d0d] border border-[#f0d878]/70 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-extrabold whitespace-nowrap shrink-0 shadow-[0_2px_10px_rgba(212,175,55,0.3)] transition cursor-pointer ${className}`}
    >
      <ArrowLeft className="w-4 h-4 stroke-[2.5] shrink-0" />
      <span>{label}</span>
    </button>
  );
};
