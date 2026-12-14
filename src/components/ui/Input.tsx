import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  pill?: boolean;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
  containerClassName?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      hint,
      error,
      pill = false,
      leftIcon,
      rightSlot,
      containerClassName = '',
      className = '',
      id,
      ...rest
    },
    ref
  ) => {
    const autoId = React.useId();
    const inputId = id || autoId;
    return (
      <div className={containerClassName}>
        {label && (
          <label htmlFor={inputId} className="block text-xs font-semibold text-mutedForeground mb-1.5">
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <span className="absolute left-3.5 text-mutedForeground pointer-events-none flex items-center" aria-hidden="true">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            className={`w-full border bg-surface text-sm text-foreground placeholder:text-mutedForeground/70 transition-colors focus:outline-none focus:ring-2 focus:ring-accent/25 focus:border-accent ${
              pill ? 'rounded-full py-2.5' : 'rounded-2xl py-2.5'
            } ${leftIcon ? 'pl-10' : 'pl-4'} ${rightSlot ? 'pr-10' : 'pr-4'} ${
              error ? 'border-destructive focus:border-destructive focus:ring-destructive/20' : 'border-border'
            } ${className}`}
            {...rest}
          />
          {rightSlot && <div className="absolute right-2.5 flex items-center">{rightSlot}</div>}
        </div>
        {error ? (
          <p role="alert" className="mt-1.5 text-xs text-destructive font-medium">
            {error}
          </p>
        ) : hint ? (
          <p className="mt-1.5 text-xs text-mutedForeground">{hint}</p>
        ) : null}
      </div>
    );
  }
);
Input.displayName = 'Input';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, hint, error, containerClassName = '', className = '', id, ...rest }, ref) => {
    const autoId = React.useId();
    const areaId = id || autoId;
    return (
      <div className={containerClassName}>
        {label && (
          <label htmlFor={areaId} className="block text-xs font-semibold text-mutedForeground mb-1.5">
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={areaId}
          className={`w-full rounded-2xl border bg-surface px-4 py-2.5 text-sm text-foreground placeholder:text-mutedForeground/70 transition-colors focus:outline-none focus:ring-2 focus:ring-accent/25 focus:border-accent ${
            error ? 'border-destructive focus:border-destructive focus:ring-destructive/20' : 'border-border'
          } ${className}`}
          {...rest}
        />
        {error ? (
          <p role="alert" className="mt-1.5 text-xs text-destructive font-medium">
            {error}
          </p>
        ) : hint ? (
          <p className="mt-1.5 text-xs text-mutedForeground">{hint}</p>
        ) : null}
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';
