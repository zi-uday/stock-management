"use client";

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  const db = /database|DATABASE_URL|ECONNREFUSED|connect/i.test(error.message);
  return (
    <div className="card p-8 max-w-lg">
      <h1 className="text-lg font-semibold mb-2">{db ? "Can’t reach the database" : "This page didn’t load"}</h1>
      <p className="text-sm text-muted mb-5">
        {db
          ? "Check that a Postgres database is connected to the project and DATABASE_URL is set, then redeploy."
          : "Try again. If it keeps happening, refresh the page."}
      </p>
      <button className="btn-primary" onClick={reset}>Try again</button>
    </div>
  );
}
