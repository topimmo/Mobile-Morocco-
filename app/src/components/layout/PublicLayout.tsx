import { Link, useLocation } from 'react-router-dom';
import { LayoutGrid, Search, Plus, Store, User } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Header } from './Header';
import { Footer } from './Footer';

interface PublicLayoutProps {
  children: React.ReactNode;
  hideFooter?: boolean;
}

export function PublicLayout({ children, hideFooter = false }: PublicLayoutProps) {
  const { user } = useAuth();
  const location = useLocation();
  const publishPath = user ? '/dashboard' : '/login';

  const itemClass = (active: boolean) => `flex flex-col items-center gap-1 text-[11px] font-semibold ${active ? 'text-[#D9531E]' : 'text-[#7A8490]'}`;

  return (
    <div className="public-site flex min-h-screen flex-col bg-background pb-[76px] md:pb-0">
      <Header />
      <main className="flex-1">{children}</main>
      {!hideFooter && <Footer />}

      <nav dir="ltr" aria-label="Navigation mobile rapide" className="fixed inset-x-0 bottom-0 z-40 flex h-[68px] items-center justify-around border-t border-[#ECE7DF] bg-white px-2 shadow-[0_-4px_18px_rgba(16,42,67,0.05)] backdrop-blur-xl md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <Link to="/" className={itemClass(location.pathname === '/')}>
          <LayoutGrid className="h-5 w-5" />
          <span>Accueil</span>
        </Link>
        <Link to="/search" className={itemClass(location.pathname.startsWith('/search'))}>
          <Search className="h-5 w-5" />
          <span>Recherche</span>
        </Link>
        <Link to={publishPath} state={user ? undefined : { from: { pathname: '/dashboard' } }} aria-label="Publier une annonce" className="-mt-7 flex h-12 w-12 items-center justify-center rounded-2xl border-4 border-white bg-[#E05A24] text-white shadow-[0_8px_20px_rgba(224,90,36,0.32)]">
          <Plus className="h-6 w-6" strokeWidth={2.6} />
        </Link>
        <Link to="/stores" className={itemClass(location.pathname.startsWith('/stores'))}>
          <Store className="h-5 w-5" />
          <span>Boutiques</span>
        </Link>
        <Link to={user ? '/profile' : '/login'} className={itemClass(location.pathname.startsWith('/profile') || location.pathname.startsWith('/login'))}>
          <User className="h-5 w-5" />
          <span>Compte</span>
        </Link>
      </nav>
    </div>
  );
}
