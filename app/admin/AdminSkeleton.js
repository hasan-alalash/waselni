export default function AdminSkeleton() {
  return (
    <main className="min-h-screen bg-gray-100 px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-7xl animate-pulse">
        <div className="space-y-3">
          <div className="h-9 w-64 rounded-lg bg-gray-200" />
          <div className="h-4 w-96 max-w-full rounded bg-gray-200" />
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div key={item} className="rounded-xl bg-white p-5 shadow-sm">
              <div className="h-4 w-24 rounded bg-gray-200" />
              <div className="mt-4 h-9 w-20 rounded bg-gray-200" />
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {[1, 2, 3, 4, 5, 6].map((section) => (
            <div key={section} className="rounded-2xl bg-white p-5 shadow-sm">
              <div className="h-6 w-40 rounded bg-gray-200" />
              <div className="mt-5 space-y-3">
                {[1, 2, 3].map((row) => (
                  <div key={row} className="h-16 rounded-xl bg-gray-100" />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
