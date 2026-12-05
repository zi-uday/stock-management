import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in · Stockroom" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main className="min-h-dvh grid place-items-center px-5">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-3 mb-8">
          <div className="grid grid-cols-2 gap-1 size-10 p-1.5 rounded-xl bg-ink">
            <span className="rounded-[3px] bg-[#5b7bd0]" />
            <span className="rounded-[3px] bg-white" />
            <span className="rounded-[3px] bg-white" />
            <span className="rounded-[3px] bg-[#d0577f]" />
          </div>
          <div>
            <p className="font-semibold leading-tight">Stockroom</p>
            <p className="text-[13px] text-muted">DRIP Clothing & Manyana Ornaments</p>
          </div>
        </div>
        <div className="card p-6 sm:p-7">
          <h1 className="text-xl font-semibold mb-1">Sign in</h1>
          <p className="text-sm text-muted mb-6">Enter the shop password to manage stock and sales.</p>
          <LoginForm next={next ?? ""} />
        </div>
      </div>
    </main>
  );
}
