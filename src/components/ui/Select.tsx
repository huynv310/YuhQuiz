import React from 'react';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  pill?: boolean;
  containerClassName?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, pill = false, containerClassName = '', className = '', id, children, ...rest }, ref) => {
    const autoId = React.useId();
    const selectId = id || autoId;
    return (
      <div className={containerClassName}>
        {label && (
          <label htmlFor={selectId} className="block text-xs font-semibold text-slate-700 mb-1.5">
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          className={`w-full border bg-white text-sm text-slate-900 transition-colors focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary ${
            pill ? 'rounded-full px-4 py-2' : 'rounded-2xl px-3.5 py-2.5'
          } ${error ? 'border-rose-400' : 'border-slate-200'} ${className}`}
          {...rest}
        >
          {children}
        </select>
        {error && (
          <p role="alert" className="mt-1 text-xs text-rose-600">
            {error}
          </p>
        )}
      </div>
    );
  }
);
Select.displayName = 'Select';
