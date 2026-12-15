import React, { useMemo } from 'react';
import { ThemedSelect, ThemedSelectOption } from './ThemedSelect';

interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size' | 'onChange'> {
  label?: string;
  error?: string;
  pill?: boolean;
  size?: 'sm' | 'md';
  searchable?: boolean;
  containerClassName?: string;
  onChange?: React.ChangeEventHandler<HTMLSelectElement>;
  onValueChange?: (value: string) => void;
}

function extractOptions(children: React.ReactNode): ThemedSelectOption[] {
  const opts: ThemedSelectOption[] = [];
  React.Children.forEach(children, (child) => {
    if (!child) return;
    if (Array.isArray(child)) {
      opts.push(...extractOptions(child));
      return;
    }
    if (React.isValidElement(child)) {
      if (child.type === 'option') {
        const props = child.props as React.OptionHTMLAttributes<HTMLOptionElement>;
        const text =
          typeof props.children === 'string' || typeof props.children === 'number'
            ? String(props.children)
            : React.Children.toArray(props.children).join('');
        const val = props.value !== undefined ? String(props.value) : text;
        opts.push({
          value: val,
          label: text,
          disabled: props.disabled,
        });
      } else if ((child.props as any)?.children) {
        opts.push(...extractOptions((child.props as any).children));
      }
    }
  });
  return opts;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      error,
      pill = false,
      size = 'md',
      searchable = false,
      containerClassName = '',
      className = '',
      id,
      value,
      defaultValue,
      disabled,
      onChange,
      onValueChange,
      children,
      ...rest
    },
    _ref
  ) => {
    const options = useMemo(() => extractOptions(children), [children]);
    const strValue = value !== undefined && value !== null ? String(value) : defaultValue !== undefined ? String(defaultValue) : '';

    const handleSelect = (nextVal: string) => {
      onValueChange?.(nextVal);
      if (onChange) {
        const synthetic = {
          target: { value: nextVal },
          currentTarget: { value: nextVal },
        } as unknown as React.ChangeEvent<HTMLSelectElement>;
        onChange(synthetic);
      }
    };

    return (
      <ThemedSelect
        id={id}
        label={label}
        error={error}
        pill={pill}
        size={size}
        searchable={searchable}
        disabled={disabled}
        value={strValue}
        onChange={handleSelect}
        options={options}
        ariaLabel={rest['aria-label'] || label}
        className={className}
        containerClassName={containerClassName}
      />
    );
  }
);
Select.displayName = 'Select';
