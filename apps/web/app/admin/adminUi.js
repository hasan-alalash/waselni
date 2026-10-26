export function Empty({ text }) {
  return <p className="card card-pad text-center text-muted">{text}</p>;
}

export function Row({ title, meta, badges, wrap = false, children }) {
  return (
    <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className={`font-bold ${wrap ? "" : "truncate"}`}>{title}</p>
        {meta && <p className="truncate text-sm text-muted">{meta}</p>}
        {badges && (
          <div className="mt-1.5 flex flex-wrap gap-1.5">{badges}</div>
        )}
      </div>
      {children && (
        <div className="flex shrink-0 flex-wrap gap-2">{children}</div>
      )}
    </div>
  );
}

export function Action({ onClick, label, danger = false, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`btn btn-sm ${danger ? "btn-danger-outline" : "btn-secondary"}`}
    >
      {label}
    </button>
  );
}

export function Pager({ page, totalPages, total, onChange }) {
  if (totalPages <= 1) {
    return <p className="mt-3 text-center text-sm text-muted">{total} نتيجة</p>;
  }

  return (
    <div className="mt-3 flex items-center justify-between gap-3">
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        className="btn btn-sm btn-secondary"
      >
        السابق
      </button>
      <p className="text-sm text-muted">
        صفحة {page} من {totalPages} · {total} نتيجة
      </p>
      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        className="btn btn-sm btn-secondary"
      >
        التالي
      </button>
    </div>
  );
}

// شريط بحث وفلترة مشترك بين قوائم المستخدمين والرحلات.
export function FilterBar({
  query,
  onQueryChange,
  onSubmit,
  placeholder,
  filter,
  onFilterChange,
  filterLabel,
  options,
  children,
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className="card flex flex-col gap-2 p-3 sm:flex-row"
    >
      {onQueryChange && (
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="field min-w-0 flex-1"
        />
      )}
      <select
        value={filter}
        onChange={(event) => onFilterChange(event.target.value)}
        aria-label={filterLabel}
        className="field sm:w-48"
      >
        {options.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      {onQueryChange && (
        <button type="submit" className="btn btn-secondary">
          بحث
        </button>
      )}
      {children}
    </form>
  );
}
