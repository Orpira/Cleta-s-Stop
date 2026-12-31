/** Ajuste con unas pocas opciones en botones: se elige con un toque. */
export function OptionGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="ah-setting" role="group" aria-label={label}>
      <span className="field-label">{label}</span>
      <div className="ah-options">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            className={o.value === value ? 'ah-option is-on' : 'ah-option'}
            aria-pressed={o.value === value}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
