import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Search, Menu, X, CirclePlus as PlusCircle, ChevronDown, Bell, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import InAppNotifications from '@/components/InAppNotifications';
import { useLanguage } from '@/contexts/LanguageContext';
import { Input } from '@/components/ui/input';

const NAV_LINKS = [
  { path: '/phones', label: 'Produits', children: [
    { path: '/phones', label: 'Smartphones' },
    { path: '/computers', label: 'Ordinateurs' },
    { path: '/phone-parts', label: 'Pièces Téléphones' },
    { path: '/computer-parts', label: 'Pièces Ordinateurs' },
    { path: '/equipment', label: 'Accessoires et équipements' },
  ]},
  { path: '/repair/phones', label: 'Services', children: [
    { path: '/repair/phones', label: 'Réparation Téléphones' },
    { path: '/repair/computers', label: 'Réparation Ordinateurs' },
    { path: '/repair-shops', label: 'Ateliers de réparation' },
  ]},
  { path: '/stores', label: 'Boutiques' },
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
    <header dir="ltr" lang="fr" className="sticky top-0 z-50 border-b border-[#E7E2D9] bg-white/95 backdrop-blur-xl">
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between gap-4 lg:h-[82px] lg:gap-6">
          <Link to="/" aria-label="Mobile Morocco - Accueil" className="flex items-center gap-3 flex-shrink-0">
            <img src="/brand-mark.svg" alt="" className="h-10 w-10 object-contain lg:h-12 lg:w-12" />
            <span className="font-grotesk text-[17px] sm:text-lg lg:text-xl font-bold tracking-tight text-[#17212B]">
              Mobile<span className="text-[#D65B2A]"> Morocco</span>
            </span>
          </Link>

          <nav aria-label="Navigation principale" className="hidden lg:flex items-center gap-1.5 rounded-full border border-[#E7E2D9] bg-[#FAF9F6] p-1">
            {NAV_LINKS.map((link) => (
              <div key={link.path} className="relative" onMouseEnter={() => link.children && setActiveDropdown(link.path)} onMouseLeave={() => setActiveDropdown(null)} onFocus={() => link.children && setActiveDropdown(link.path)} onKeyDown={(event) => { if (event.key === 'Escape') setActiveDropdown(null); }}>
                <Link to={link.path} className={`flex items-center gap-1 px-3.5 py-2.5 rounded-full text-[13px] font-semibold transition-colors ${
                  location.pathname.startsWith(link.path) ? 'text-[#D65B2A] bg-[#D65B2A]/10' : 'text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8]'
                }`}>
                  {link.label}
                  {link.children && <ChevronDown className="h-3.5 w-3.5" />}
                </Link>
                {link.children && activeDropdown === link.path && (
                  <div className="absolute top-full left-0 mt-1 w-56 rounded-xl border border-[#E7E2D9] bg-white/98 backdrop-blur-xl shadow-2xl overflow-hidden">
                    {link.children.map((child) => (
                      <Link key={child.path} to={child.path} className="flex items-center px-4 py-3 text-sm text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8] transition-colors">{child.label}</Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </nav>

          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-md xl:max-w-xl mx-3 xl:mx-5">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71808D]" />
              <Input name="q" aria-label="Rechercher produits, services" placeholder="Rechercher produits, services..." className="w-full pl-11 h-11 rounded-full bg-[#F7F5F0] border-[#E7E2D9] text-sm placeholder:text-[#71808D] focus:border-[#D65B2A]/50 focus:ring-[#D65B2A]/20" />
            </div>
          </form>

          <div className="flex items-center gap-2 lg:gap-2.5">
            <button onClick={() => setSearchOpen(!searchOpen)} aria-label="Rechercher" className="md:hidden flex h-11 w-11 items-center justify-center rounded-lg text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8] transition-colors"><Search className="h-5 w-5" /></button>
            {user ? (
              <InAppNotifications userId={user.id} language={language} />
            ) : (
              <button type="button" onClick={() => navigate('/login', { state: { from: { pathname: '/dashboard' } } })} aria-label="Notifications" className="flex h-11 w-11 items-center justify-center rounded-lg text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8] transition-colors">
                <Bell className="h-5 w-5" />
              </button>
            )}
            <Link to={user ? '/profile' : '/login'} aria-label={user ? 'Mon profil' : 'Connexion'} className="hidden sm:flex h-11 w-11 items-center justify-center rounded-lg text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8] transition-colors"><User className="h-5 w-5" /></Link>
            {!user && <Link to="/register" className="hidden lg:inline-flex h-9 items-center rounded-lg px-3 text-sm font-semibold text-[#C6532A] transition-colors hover:bg-[#FFF1E9]">Créer un compte</Link>}
            <Link to={publishPath} state={user ? undefined : { from: { pathname: '/dashboard' } }}>
              <Button size="sm" aria-label="Publier une annonce" className="bg-[#D65B2A] hover:bg-[#B94A20] text-white font-medium shadow-sm gap-1.5"><PlusCircle className="h-4 w-4" /><span className="hidden sm:inline">Publier</span></Button>
            </Link>
            <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'} className="lg:hidden flex h-11 w-11 items-center justify-center rounded-lg text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8] transition-colors">{mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
          </div>
        </div>
      </div>

      {searchOpen && (
        <div className="md:hidden border-t border-[#E7E2D9] px-4 py-3 bg-white/95 backdrop-blur-xl">
          <form onSubmit={handleSearch}><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71808D]" /><Input name="q" aria-label="Rechercher" placeholder="Rechercher..." className="w-full pl-10 h-10 bg-[#F4F1EB] border-[#E7E2D9] text-sm" autoFocus /></div></form>
        </div>
      )}

      {mobileMenuOpen && (
        <div dir={isRTL ? 'rtl' : 'ltr'} className="lg:hidden border-t border-[#E7E2D9] bg-white/98 backdrop-blur-xl">
          <nav dir={isRTL ? 'rtl' : 'ltr'} className="container mx-auto w-full max-w-2xl px-4 py-3 space-y-1 text-start">
            {NAV_LINKS.map((link) => (
              <div key={link.path}>
                <Link to={link.path} onClick={() => !link.children && setMobileMenuOpen(false)} className={`flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                  location.pathname.startsWith(link.path) ? 'text-[#D65B2A] bg-[#D65B2A]/10' : 'text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8]'
                }`}>{link.label}{link.children && <ChevronDown className="h-4 w-4" />}</Link>
                {link.children && <div className="ms-4 space-y-0.5 mt-0.5">{link.children.map((child) => <Link key={child.path} to={child.path} onClick={() => setMobileMenuOpen(false)} className="flex items-center px-4 py-2 rounded-lg text-sm text-[#71808D] hover:text-[#D65B2A] hover:bg-[#F1EEE8] transition-colors">{child.label}</Link>)}</div>}
              </div>
            ))}
            <div className="pt-3 border-t border-[#E7E2D9] mt-3 space-y-2">
              <Link to={user ? '/profile' : '/login'} onClick={() => setMobileMenuOpen(false)}><Button variant="outline" className="w-full border-[#E7E2D9] text-[#596675] hover:text-[#D65B2A]"><User className="h-4 w-4 me-2" />{user ? 'Mon profil' : 'Se connecter'}</Button></Link>
              {!user && <Link to="/register" onClick={() => setMobileMenuOpen(false)}><Button className="w-full bg-[#FFF1E9] text-[#B94A20] hover:bg-[#FCE3D5]"><User className="h-4 w-4 mr-2" />Créer un compte</Button></Link>}
              <Link to={publishPath} state={user ? undefined : { from: { pathname: '/dashboard' } }} onClick={() => setMobileMenuOpen(false)}><Button className="w-full bg-[#D65B2A] hover:bg-[#B94A20] text-white mt-2"><PlusCircle className="h-4 w-4 me-2" />Publier une Annonce</Button></Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
