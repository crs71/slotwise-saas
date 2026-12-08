import { Logo } from '@/components/logo';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 items-start justify-center px-5 py-12 sm:items-center">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center"><Logo /></div>
        <div className="card">{children}</div>
      </div>
    </main>
  );
}
