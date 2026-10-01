export default function AdminSkeleton() {
  return (
    <main className="page" aria-busy="true">
      <div className="skeleton-shimmer h-8 w-48 max-w-full rounded-xl" />
      <div className="skeleton-shimmer mt-3 h-4 w-72 max-w-full rounded" />

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[1, 2, 3, 4, 5, 6].map((item) => (
          <div key={item} className="card p-4">
            <div className="skeleton-shimmer h-3 w-20 rounded" />
            <div className="skeleton-shimmer mt-3 h-6 w-12 rounded" />
          </div>
        ))}
      </div>

      <div className="mt-5 space-y-2">
        {[1, 2, 3, 4].map((row) => (
          <div key={row} className="card p-4">
            <div className="skeleton-shimmer h-4 w-1/2 rounded" />
            <div className="skeleton-shimmer mt-2 h-3 w-1/3 rounded" />
          </div>
        ))}
      </div>
    </main>
  );
}
