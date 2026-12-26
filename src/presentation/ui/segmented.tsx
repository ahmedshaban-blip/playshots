interface Option<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
  /**
   * Direction for the option text alone. Sizes are written width x height, and in
   * an RTL page the bidi algorithm swaps two number runs around the neutral x, so
   * 1080x1920 renders as 1920x1080. The labels are LTR even when the page is not.
   */
  optionDir?: 'ltr' | 'rtl';
}

export function Segmented<T extends string>({ value, options, onChange, ariaLabel, optionDir }: Props<T>) {
  return (
    <div className="seg" role="tablist" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={option.value === value}
          dir={optionDir}
          className={`seg-btn${option.value === value ? ' is-on' : ''}`}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
