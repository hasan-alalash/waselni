export default function DashboardSkeleton() {
  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl animate-pulse">
        <div className="mb-8 space-y-3">
          <div className="h-9 w-64 rounded-lg bg-gray-200" />
          <div className="h-4 w-80 max-w-full rounded bg-gray-200" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div key={item} className="rounded-2xl bg-white p-6 shadow-sm">
              <div className="h-4 w-24 rounded bg-gray-200" />
              <div className="mt-4 h-10 w-16 rounded bg-gray-200" />
              <div className="mt-3 h-3 w-36 rounded bg-gray-100" />
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-2xl bg-white p-6 shadow-sm">
          <div className="h-6 w-40 rounded bg-gray-200" />
          <div className="mt-3 h-4 w-72 max-w-full rounded bg-gray-100" />
          <div className="mt-8 h-16 rounded-xl bg-gray-100" />
        </div>

        <div className="mt-8 rounded-2xl bg-white p-6 shadow-sm">
          <div className="h-6 w-48 rounded bg-gray-200" />
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="h-14 rounded-xl bg-gray-100" />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
