export default function DashboardSkeleton() {
  return (
    <main className="page" aria-busy="true">
      <div className="skeleton-shimmer h-4 w-24 rounded" />
      <div className="skeleton-shimmer mt-2 h-8 w-56 max-w-full rounded-xl" />
      <div className="skeleton-shimmer mt-4 h-24 rounded-2xl" />

      <div className="mt-4 grid grid-cols-3 gap-3">
        {[1, 2, 3].map((item) => (
          <div key={item} className="card p-4">
            <div className="skeleton-shimmer mx-auto h-7 w-10 rounded" />
            <div className="skeleton-shimmer mx-auto mt-2 h-3 w-14 rounded" />
          </div>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="card p-4">
            <div className="skeleton-shimmer h-10 w-10 rounded-xl" />
            <div className="skeleton-shimmer mt-3 h-4 w-20 rounded" />
          </div>
        ))}
      </div>
    </main>
  );
}
