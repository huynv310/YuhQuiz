import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  interactive?: boolean;
}

const PAD: Record<NonNullable<CardProps['padding']>, string> = {
  none: '',
  sm: 'p-5',
  md: 'p-6',
  lg: 'p-7',
};

export const Card: React.FC<CardProps> = ({
  padding = 'md',
  interactive = false,
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`bg-[var(--yq-surface-glass)] backdrop-blur-md border border-border rounded-[27px] shadow-card text-foreground ${
      interactive
        ? 'hover:-translate-y-1 hover:border-accent transition-[transform,border-color,box-shadow] duration-200'
        : ''
    } ${PAD[padding]} ${className}`}
    {...rest}
  >
    {children}
  </div>
);

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <div className={`pb-3.5 border-b border-border/70 flex items-center justify-between gap-3 ${className}`} {...rest}>
    {children}
  </div>
);

export const CardContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <div className={`pt-4 ${className}`} {...rest}>
    {children}
  </div>
);

export const CardFooter: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <div className={`pt-3.5 mt-4 border-t border-border/70 flex items-center justify-between gap-2 ${className}`} {...rest}>
    {children}
  </div>
);
