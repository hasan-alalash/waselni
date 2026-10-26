export default function PageSkeleton({ variant = "list" }) {
  const rows = variant === "detail" ? 2 : 4;

  return (
    <main className="page page-medium" aria-busy="true">
      <div className="skeleton-shimmer h-8 w-48 max-w-full rounded-xl" />
      <div className="skeleton-shimmer mt-3 h-4 w-72 max-w-full rounded" />
      <div
        className={
          variant === "cards"
            ? "mt-6 grid gap-4 sm:grid-cols-2"
            : "mt-6 space-y-4"
        }
      >
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="card card-pad">
            <div className="skeleton-shimmer h-5 w-2/3 rounded" />
            <div className="skeleton-shimmer mt-4 h-4 w-full rounded" />
            <div className="skeleton-shimmer mt-2 h-4 w-4/5 rounded" />
            {variant === "detail" && (
              <div className="skeleton-shimmer mt-5 h-40 w-full rounded-2xl" />
            )}
            <div className="skeleton-shimmer mt-5 h-11 w-32 rounded-xl" />
          </div>
        ))}
      </div>
    </main>
  );
}
