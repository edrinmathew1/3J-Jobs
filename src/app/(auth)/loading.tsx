export default function AuthLoading() {
  return (
    <div
      className="space-y-4 py-4"
      role="status"
      aria-label="Loading authentication"
    >
      <div className="bg-muted mx-auto h-6 w-40 animate-pulse rounded" />
      <div className="bg-muted h-11 w-full animate-pulse rounded-lg" />
      <div className="bg-muted h-11 w-full animate-pulse rounded-lg" />
      <div className="bg-muted h-11 w-full animate-pulse rounded-lg" />
      <span className="sr-only">Loading authentication screen...</span>
    </div>
  );
}
