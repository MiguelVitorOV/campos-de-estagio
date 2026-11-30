export function Field({ label, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input {...props} />
    </label>
  );
}

export function SelectField({ label, options, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select {...props}>
        {options.map((option) => {
          const isObj = typeof option === 'object' && option !== null;
          const value = isObj ? option.value : option;
          const text = isObj ? option.label : option;
          return (
            <option key={String(value)} value={value}>
              {text}
            </option>
          );
        })}
      </select>
    </label>
  );
}

export function TextareaField({ label, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <textarea {...props} />
    </label>
  );
}
