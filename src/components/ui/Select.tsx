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
          <label htmlFor={selectId} className="block text-xs font-semibold text-mutedForeground mb-1.5">
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          className={`w-full border bg-surface text-sm text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-accent/25 focus:border-accent ${
            pill ? 'rounded-full px-4 py-2.5' : 'rounded-2xl px-4 py-2.5'
          } ${error ? 'border-destructive' : 'border-border'} ${className}`}
          {...rest}
        >
          {children}
        </select>
        {error && (
          <p role="alert" className="mt-1.5 text-xs text-destructive font-medium">
            {error}
          </p>
        )}
      </div>
    );
  }
);
Select.displayName = 'Select';
