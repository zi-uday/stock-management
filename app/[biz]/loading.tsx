export default function Loading() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy>
      <div className="h-8 w-56 rounded-lg bg-line" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl bg-line/70" />
        ))}
      </div>
      <div className="h-72 rounded-2xl bg-line/60" />
    </div>
  );
}
