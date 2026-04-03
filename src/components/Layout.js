import Link from 'next/link';
import { useRouter } from 'next/router';

const navItems = [
  { href: '/', label: 'Home' },
  { href: '/teams', label: 'Teams' },
  { href: '/matches/new', label: 'Match' }
];

export default function Layout({ title, children, user }) {
  const router = useRouter();

  async function logout() {
    await fetch('/api/auth/logout', {
      method: 'POST'
    });
    router.push('/login');
  }

  return (
    <div className="min-h-screen pb-24">
      <header className="sticky top-0 z-20 border-b border-pitch-100 bg-white/95 text-scoreboard-900 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs uppercase tracking-[0.35em] text-accent">Hamro Cricket Score</p>
            <h1 className="text-xl font-semibold sm:text-2xl">{title}</h1>
          </div>
          <div className="flex items-center gap-3">
            {user ? (
              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium text-scoreboard-900">{user.name}</p>
                <p className="text-xs text-slate-500">{user.email}</p>
              </div>
            ) : null}
            {user ? (
              <button
                className="rounded-2xl border border-scoreboard-900/15 bg-scoreboard-900 px-4 py-2 text-sm font-semibold text-white"
                type="button"
                onClick={logout}
              >
                Logout
              </button>
            ) : null}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-pitch-100 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto grid max-w-3xl grid-cols-3 gap-3">
          {navItems.map(function mapItem(item) {
            const isActive = router.pathname === item.href;

            return (
              <Link
                key={item.href}
                className={
                  'rounded-2xl px-4 py-3 text-center text-sm font-semibold ' +
                  (isActive ? 'bg-gradient-to-r from-scoreboard-900 to-accent text-white' : 'bg-pitch-50 text-scoreboard-900')
                }
                href={item.href}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
