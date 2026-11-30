export default function FilterBar({ children, disabled = false }) {
  return (
    <fieldset className="card filter-bar" disabled={disabled}>
      <legend className="sr-only">Filtros de listagem</legend>
      {children}
    </fieldset>
  );
}
