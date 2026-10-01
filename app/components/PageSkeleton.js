export default function PageSkeleton({ variant = "list" }) {
  const rows = variant === "detail" ? 4 : 6;

  return (
    <main className="min-h-screen bg-[var(--background)] px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-6xl page-enter">
        <div className="skeleton-shimmer h-9 w-64 rounded-xl" />
        <div className="skeleton-shimmer mt-3 h-4 w-96 max-w-full rounded" />
        <div
          className={
            variant === "cards"
              ? "mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
              : "mt-8 space-y-4"
          }
        >
          {Array.from({ length: rows }, (_, index) => (
            <div key={index} className="surface p-5">
              <div className="skeleton-shimmer h-5 w-2/3 rounded" />
              <div className="skeleton-shimmer mt-4 h-4 w-full rounded" />
              <div className="skeleton-shimmer mt-2 h-4 w-4/5 rounded" />
              {variant === "detail" && (
                <div className="skeleton-shimmer mt-6 h-48 w-full rounded-2xl" />
              )}
              <div className="skeleton-shimmer mt-5 h-11 w-32 rounded-xl" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
