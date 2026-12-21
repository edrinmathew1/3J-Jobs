export default function AdminProtectedLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true">
      <div className="space-y-2">
        <div className="bg-muted h-7 w-44 rounded" />
        <div className="bg-muted h-3.5 w-72 rounded" />
      </div>
      <div className="border-border grid grid-cols-2 gap-6 border-y py-5 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="space-y-2">
            <div className="bg-muted h-3 w-20 rounded" />
            <div className="bg-muted h-8 w-14 rounded" />
          </div>
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="bg-muted/70 h-11 w-full rounded" />
        ))}
      </div>
    </div>
  );
}
