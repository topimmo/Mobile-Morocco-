import { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Search, Menu, X, Plus, ChevronDown, Bell, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import InAppNotifications from '@/components/InAppNotifications';
import { useLanguage } from '@/contexts/LanguageContext';
import { Input } from '@/components/ui/input';

const NAV_LINKS = [
  { path: '/phones', label: 'Annonces', children: [
    { path: '/phones', label: 'Smartphones' },
    { path: '/computers', label: 'Ordinateurs' },
    { path: '/phone-parts', label: 'Pièces Téléphones' },
    { path: '/computer-parts', label: 'Pièces Ordinateurs' },
    { path: '/equipment', label: 'Accessoires et équipements' },
  ]},
  { path: '/stores', label: 'Boutiques' },
  { path: '/repair/phones', label: 'Réparation', children: [
    { path: '/repair/phones', label: 'Réparation Téléphones' },
    { path: '/repair/computers', label: 'Réparation Ordinateurs' },
    { path: '/repair-shops', label: 'Ateliers de réparation' },
  ]},
  { path: '/phone-parts', label: 'Pièces détachées' },
];

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { language } = useLanguage();
  const isRTL = language === 'ar';
  const publishPath = user ? '/dashboard' : '/login';

  // Keep header chrome stable across pages and close transient panels on navigation.
  useEffect(() => {
    setMobileMenuOpen(false);
    setSearchOpen(false);
    setActiveDropdown(null);
  }, [location.pathname]);

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const q = formData.get('q') as string;
    if (q.trim()) {
      navigate(`/search?q=${encodeURIComponent(q.trim())}`);
      setSearchOpen(false);
      setMobileMenuOpen(false);
    }
  };

  return (
    <header dir="ltr" lang="fr" className="sticky top-0 z-50 border-b border-[#ECE7DF] bg-white/95 backdrop-blur-xl">
      <div className="container mx-auto px-4 lg:px-6">
        <div className="flex h-[68px] items-center justify-between gap-3 lg:h-[84px] lg:gap-6">
          <Link to="/" aria-label="Mobile Morocco - Accueil" className="flex flex-shrink-0 items-center gap-2.5">
            <img src="/brand-mark.svg" alt="" className="h-9 w-9 flex-shrink-0 object-contain lg:h-11 lg:w-11" />
            <span className="font-grotesk text-[17px] font-extrabold tracking-tight text-[#102A43] sm:text-lg lg:text-[22px]">
              Mobile<span className="text-[#D9531E]"> Morocco</span>
            </span>
          </Link>

          <nav aria-label="Navigation principale" className="hidden lg:flex items-center gap-7">
            {NAV_LINKS.map((link) => (
              <div key={link.path} className="relative" onMouseEnter={() => link.children && setActiveDropdown(link.path)} onMouseLeave={() => setActiveDropdown(null)} onFocus={() => link.children && setActiveDropdown(link.path)} onKeyDown={(event) => { if (event.key === 'Escape') setActiveDropdown(null); }}>
                <Link to={link.path} className={`flex items-center gap-1 py-2 text-[15px] font-semibold transition-colors ${
                  location.pathname.startsWith(link.path) ? 'text-[#D9531E]' : 'text-[#3B4956] hover:text-[#D9531E]'
                }`}>
                  {link.label}
                  {link.children && <ChevronDown className="h-3.5 w-3.5" />}
                </Link>
                {link.children && activeDropdown === link.path && (
                  <div className="absolute left-0 top-full mt-1 w-56 overflow-hidden rounded-xl border border-[#ECE7DF] bg-white/98 shadow-xl backdrop-blur-xl">
                    {link.children.map((child) => (
                      <Link key={child.path} to={child.path} className="flex items-center px-4 py-3 text-sm text-[#596675] transition-colors hover:bg-[#FFF4EC] hover:text-[#D9531E]">{child.label}</Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </nav>

          <div className="flex flex-shrink-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen(!searchOpen)}
              aria-label="Rechercher produits, services"
              aria-expanded={searchOpen}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F6F3EE] text-[#102A43] transition-colors hover:bg-[#EFEAE2]"
            >
              <Search className="h-[19px] w-[19px]" />
            </button>

            {user ? (
              <InAppNotifications userId={user.id} language={language} />
            ) : (
              <button type="button" onClick={() => navigate('/login', { state: { from: { pathname: '/dashboard' } } })} aria-label="Notifications" className="hidden h-10 w-10 items-center justify-center rounded-full text-[#596675] transition-colors hover:bg-[#F6F3EE] hover:text-[#D9531E] md:flex">
                <Bell className="h-5 w-5" />
              </button>
            )}

            <Link to={user ? '/profile' : '/login'} aria-label={user ? 'Mon profil' : 'Connexion'} className="hidden h-10 w-10 items-center justify-center rounded-full text-[#596675] transition-colors hover:bg-[#F6F3EE] hover:text-[#D9531E] sm:flex lg:hidden"><User className="h-5 w-5" /></Link>
            <Link to={user ? '/profile' : '/login'} className="hidden text-sm font-semibold text-[#3B4956] transition-colors hover:text-[#D9531E] xl:inline-flex">
              {user ? 'Mon profil' : 'Se connecter'}
            </Link>

            <Link to={publishPath} state={user ? undefined : { from: { pathname: '/dashboard' } }} className="flex-shrink-0">
              <span className="inline-flex h-10 items-center gap-1 rounded-full bg-[#D9531E] px-3.5 text-xs font-bold text-white shadow-[0_4px_12px_rgba(217,83,30,0.22)] transition-colors hover:bg-[#B94418] sm:px-4 sm:text-sm lg:px-5">
                <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={2.6} />
                <span>Publier</span>
              </span>
            </Link>

            <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={mobileMenuOpen} className="flex h-10 w-10 items-center justify-center rounded-lg text-[#102A43] transition-colors hover:bg-[#F6F3EE] lg:hidden">
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {searchOpen && (
        <div className="border-t border-[#ECE7DF] bg-white/98 px-4 py-3 shadow-lg backdrop-blur-xl">
          <form onSubmit={handleSearch} className="container mx-auto max-w-2xl">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A94A0]" />
              <Input name="q" aria-label="Rechercher" placeholder="Rechercher produits, services..." className="h-11 w-full rounded-xl bg-[#F7F5F0] border-[#E7E2D9] pl-10 text-sm focus:border-[#D9531E]/50 focus:ring-[#D9531E]/20" autoFocus />
            </div>
          </form>
        </div>
      )}

      {mobileMenuOpen && (
        <div dir={isRTL ? 'rtl' : 'ltr'} className="max-h-[calc(100vh-68px)] overflow-y-auto border-t border-[#ECE7DF] bg-white/98 backdrop-blur-xl lg:hidden">
          <nav dir={isRTL ? 'rtl' : 'ltr'} className="container mx-auto w-full max-w-2xl space-y-1 px-4 py-3 text-start">
            {NAV_LINKS.map((link) => (
              <div key={link.path}>
                <Link to={link.path} onClick={() => !link.children && setMobileMenuOpen(false)} className={`flex items-center justify-between rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
                  location.pathname.startsWith(link.path) ? 'bg-[#D9531E]/10 text-[#D9531E]' : 'text-[#102A43] hover:bg-[#F7F5F0]'
                }`}>{link.label}{link.children && <ChevronDown className="h-4 w-4" />}</Link>
                {link.children && <div className="ms-4 mt-0.5 space-y-0.5">{link.children.map((child) => <Link key={child.path} to={child.path} onClick={() => setMobileMenuOpen(false)} className="flex items-center rounded-lg px-4 py-2 text-sm text-[#687482] hover:text-[#D9531E]">{child.label}</Link>)}</div>}
              </div>
            ))}
            <div className="mt-3 space-y-2 border-t border-[#ECE7DF] pt-3">
              <Link to={user ? '/profile' : '/login'} onClick={() => setMobileMenuOpen(false)}><Button variant="outline" className="w-full border-[#E7E2D9] text-[#3B4956]"><User className="me-2 h-4 w-4" />{user ? 'Mon profil' : 'Se connecter'}</Button></Link>
              {!user && <Link to="/register" onClick={() => setMobileMenuOpen(false)}><Button className="w-full bg-[#FFF1E9] text-[#B94A20] hover:bg-[#FCE3D5]">Créer un compte</Button></Link>}
              <Link to={publishPath} state={user ? undefined : { from: { pathname: '/dashboard' } }} onClick={() => setMobileMenuOpen(false)}><Button className="mt-1 w-full rounded-xl bg-[#D9531E] text-white hover:bg-[#B94418]"><Plus className="me-2 h-4 w-4" />Publier une annonce</Button></Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
