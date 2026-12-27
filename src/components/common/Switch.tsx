import React from 'react';

interface SwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  disabled?: boolean;
  tone?: 'buy' | 'accent';
}

export const Switch: React.FC<SwitchProps> = ({
  checked,
  onChange,
  label,
  disabled = false,
  tone = 'buy',
}) => {
  const activeBg = tone === 'buy' ? 'bg-[#16C784]' : 'bg-[#F5A623]';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex min-h-[44px] min-w-[52px] items-center justify-center focus-visible:outline-none ${
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
      }`}
    >
      <span
        className={`relative flex h-7 w-12 items-center rounded-full transition-colors duration-200 ${
          checked ? activeBg : 'bg-slate-300 dark:bg-[#2C3440]'
        }`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </span>
    </button>
  );
};
