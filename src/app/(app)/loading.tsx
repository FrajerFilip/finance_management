export default function Loading() {
  return (
    <div className="animate-pulse space-y-4 pt-16" aria-label="Načítání">
      <div className="h-36 rounded-2xl bg-surface-2" />
      <div className="h-16 rounded-2xl bg-surface-2" />
      <div className="h-48 rounded-2xl bg-surface-2" />
    </div>
  );
}
