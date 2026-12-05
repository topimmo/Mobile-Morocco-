import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Search, Menu, X, CirclePlus as PlusCircle, ChevronDown, Bell, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const NAV_LINKS = [
  { path: '/phones', label: 'Produits', children: [
    { path: '/phones', label: 'Smartphones' },
    { path: '/phone-parts', label: 'Pièces Téléphones' },
    { path: '/computers', label: 'Ordinateurs' },
    { path: '/computer-parts', label: 'Pièces Ordinateurs' },
    { path: '/equipment', label: 'Équipements' },
  ]},
  { path: '/repair/phones', label: 'Services', children: [
    { path: '/repair/phones', label: 'Réparation Téléphones' },
    { path: '/repair/computers', label: 'Réparation Ordinateurs' },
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
    <header className="sticky top-0 z-50 border-b border-[#E7E2D9] bg-white/95 shadow-[0_4px_24px_rgba(23,33,43,0.045)] backdrop-blur-xl">
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between gap-4">
          <Link to="/" aria-label="Mobile Morocco - Accueil" className="flex items-center gap-2.5 flex-shrink-0">
            <img src="/brand-mark.svg" alt="" className="h-10 w-10 object-contain" />
            <span className="font-grotesk text-[17px] sm:text-lg font-bold tracking-tight text-[#17212B]">
              Mobile<span className="text-[#D65B2A]"> Morocco</span>
            </span>
          </Link>

          <nav aria-label="Navigation principale" className="hidden lg:flex items-center gap-1">
            {NAV_LINKS.map((link) => (
              <div key={link.path} className="relative" onMouseEnter={() => link.children && setActiveDropdown(link.path)} onMouseLeave={() => setActiveDropdown(null)}>
                <Link to={link.path} className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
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

          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-md mx-4">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71808D]" />
              <Input name="q" placeholder="Rechercher produits, services..." className="w-full pl-10 h-10 bg-[#F4F1EB] border-[#E7E2D9] text-sm placeholder:text-[#71808D] focus:border-[#D65B2A]/50 focus:ring-[#D65B2A]/20" />
            </div>
          </form>

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setSearchOpen(!searchOpen)} aria-label="Rechercher" aria-expanded={searchOpen} aria-controls="mobile-search-panel" className="md:hidden flex h-9 w-9 items-center justify-center rounded-lg text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8] transition-colors"><Search className="h-5 w-5" /></button>
            <button type="button" onClick={() => navigate(user ? '/dashboard?view=support' : '/login', user ? undefined : { state: { from: { pathname: '/dashboard' } } })} aria-label="Notifications" className="flex h-9 w-9 items-center justify-center rounded-lg text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8] transition-colors">
              <Bell className="h-5 w-5" />
            </button>
            <Link to={user ? '/profile' : '/login'} aria-label={user ? 'Mon profil' : 'Connexion'} className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8] transition-colors"><User className="h-5 w-5" /></Link>
            <Link to={publishPath} state={user ? undefined : { from: { pathname: '/dashboard' } }}>
              <Button size="sm" className="bg-[#D65B2A] hover:bg-[#B94A20] text-white font-medium shadow-sm gap-1.5"><PlusCircle className="h-4 w-4" /><span className="hidden sm:inline">Publier</span></Button>
            </Link>
            <button type="button" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={mobileMenuOpen} aria-controls="mobile-navigation" className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8] transition-colors">{mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
          </div>
        </div>
      </div>

      {searchOpen && (
        <div id="mobile-search-panel" className="md:hidden border-t border-[#E7E2D9] px-4 py-3 bg-white/95 backdrop-blur-xl">
          <form onSubmit={handleSearch}><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71808D]" /><Input name="q" placeholder="Rechercher..." className="w-full pl-10 h-10 bg-[#F4F1EB] border-[#E7E2D9] text-sm" autoFocus /></div></form>
        </div>
      )}

      {mobileMenuOpen && (
        <div id="mobile-navigation" className="lg:hidden border-t border-[#E7E2D9] bg-white/98 shadow-[0_18px_36px_rgba(23,33,43,0.08)] backdrop-blur-xl">
          <nav aria-label="Navigation mobile" className="container mx-auto px-4 py-4 space-y-1">
            {NAV_LINKS.map((link) => (
              <div key={link.path}>
                <Link to={link.path} onClick={() => setMobileMenuOpen(false)} className={`flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                  location.pathname.startsWith(link.path) ? 'text-[#D65B2A] bg-[#D65B2A]/10' : 'text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8]'
                }`}>{link.label}{link.children && <ChevronDown className="h-4 w-4" />}</Link>
                {link.children && <div className="ml-4 space-y-1 mt-1">{link.children.map((child) => <Link key={child.path} to={child.path} onClick={() => setMobileMenuOpen(false)} className="flex items-center px-4 py-2.5 rounded-lg text-sm text-[#71808D] hover:text-[#D65B2A] hover:bg-[#F1EEE8] transition-colors">{child.label}</Link>)}</div>}
              </div>
            ))}
            <div className="pt-3 border-t border-[#E7E2D9] mt-3 space-y-2">
              <Link to={user ? '/profile' : '/login'} onClick={() => setMobileMenuOpen(false)}><Button variant="outline" className="w-full border-[#E7E2D9] text-[#596675] hover:text-[#D65B2A]"><User className="h-4 w-4 mr-2" />{user ? 'Mon profil' : 'S’inscrire / Connexion'}</Button></Link>
              <Link to={publishPath} state={user ? undefined : { from: { pathname: '/dashboard' } }} onClick={() => setMobileMenuOpen(false)}><Button className="w-full bg-[#D65B2A] hover:bg-[#B94A20] text-white mt-2"><PlusCircle className="h-4 w-4 mr-2" />Publier une Annonce</Button></Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
