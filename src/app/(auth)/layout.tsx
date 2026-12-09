export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 py-12">
      <div className="mb-8 text-center">
        <div className="text-3xl">🎵</div>
        <p className="mt-2 text-lg font-bold">合唱団アプリ</p>
      </div>
      {children}
    </main>
  );
}
