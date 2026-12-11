import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Search, Menu, X, CirclePlus as PlusCircle, ChevronDown, Bell, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
  const publishPath = user ? '/dashboard' : '/login';

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const q = String(formData.get('q') || '').trim();
    if (!q) return;
    navigate(`/search?q=${encodeURIComponent(q)}`);
    setSearchOpen(false);
    setMobileMenuOpen(false);
  };

  const closeMobileNavigation = () => {
    setMobileMenuOpen(false);
    setActiveDropdown(null);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[#E7E2D9] bg-white/95 backdrop-blur-xl">
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between gap-4">
          <Link to="/" aria-label="Mobile Morocco - Accueil" className="flex min-w-0 flex-shrink-0 items-center gap-2.5">
            <img src="/brand-mark.svg" alt="" className="h-10 w-10 object-contain" />
            <span className="font-grotesk text-[17px] sm:text-lg font-bold tracking-tight text-[#17212B]">
              Mobile<span className="text-[#D65B2A]"> Morocco</span>
            </span>
          </Link>

          <nav aria-label="Navigation principale" className="hidden lg:flex items-center gap-1">
            {NAV_LINKS.map((link) => (
              <div key={link.path} className="relative" onMouseEnter={() => link.children && setActiveDropdown(link.path)} onMouseLeave={() => setActiveDropdown(null)}>
                <Link
                  to={link.path}
                  aria-haspopup={link.children ? 'true' : undefined}
                  aria-expanded={link.children ? activeDropdown === link.path : undefined}
                  onFocus={() => link.children && setActiveDropdown(link.path)}
                  className={`flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D65B2A] focus-visible:ring-offset-2 ${
                    location.pathname.startsWith(link.path) ? 'text-[#D65B2A] bg-[#D65B2A]/10' : 'text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8]'
                  }`}
                >
                  {link.label}
                  {link.children && <ChevronDown className="h-3.5 w-3.5" />}
                </Link>
                {link.children && activeDropdown === link.path && (
                  <div className="absolute left-0 top-full mt-1 w-56 overflow-hidden rounded-xl border border-[#E7E2D9] bg-white shadow-xl">
                    {link.children.map((child) => (
                      <Link key={child.path} to={child.path} onClick={() => setActiveDropdown(null)} className="flex items-center px-4 py-3 text-sm text-[#596675] transition-colors hover:bg-[#F1EEE8] hover:text-[#D65B2A] focus-visible:outline-none focus-visible:bg-[#F1EEE8]">
                        {child.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </nav>

          <form onSubmit={handleSearch} role="search" className="hidden md:flex flex-1 max-w-md mx-4">
            <div className="relative w-full">
              <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71808D]" />
              <Input name="q" aria-label="Rechercher des produits et services" placeholder="Rechercher produits, services..." className="h-10 w-full border-[#E7E2D9] bg-[#F4F1EB] pl-10 text-sm placeholder:text-[#71808D] focus:border-[#D65B2A]/50 focus:ring-[#D65B2A]/20" />
            </div>
          </form>

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setSearchOpen((open) => !open)} aria-label="Rechercher" aria-expanded={searchOpen} aria-controls="mobile-search-panel" className="md:hidden flex h-9 w-9 items-center justify-center rounded-lg text-[#596675] transition-colors hover:bg-[#F1EEE8] hover:text-[#D65B2A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D65B2A]">
              {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
            </button>
            <button type="button" onClick={() => navigate(user ? '/dashboard?view=support' : '/login', user ? undefined : { state: { from: { pathname: '/dashboard' } } })} aria-label="Notifications" className="flex h-9 w-9 items-center justify-center rounded-lg text-[#596675] transition-colors hover:bg-[#F1EEE8] hover:text-[#D65B2A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D65B2A]">
              <Bell className="h-5 w-5" />
            </button>
            <Link to={user ? '/profile' : '/login'} aria-label={user ? 'Mon profil' : 'Connexion'} className="hidden h-9 w-9 items-center justify-center rounded-lg text-[#596675] transition-colors hover:bg-[#F1EEE8] hover:text-[#D65B2A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D65B2A] sm:flex">
              <User className="h-5 w-5" />
            </Link>
            <Link to={publishPath} state={user ? undefined : { from: { pathname: '/dashboard' } }}>
              <Button size="sm" className="gap-1.5 bg-[#D65B2A] font-medium text-white shadow-sm hover:bg-[#B94A20]">
                <PlusCircle className="h-4 w-4" /><span className="hidden sm:inline">Publier</span>
              </Button>
            </Link>
            <button type="button" onClick={() => setMobileMenuOpen((open) => !open)} aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={mobileMenuOpen} aria-controls="mobile-primary-navigation" className="flex h-9 w-9 items-center justify-center rounded-lg text-[#596675] transition-colors hover:bg-[#F1EEE8] hover:text-[#D65B2A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D65B2A] lg:hidden">
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {searchOpen && (
        <div id="mobile-search-panel" className="border-t border-[#E7E2D9] bg-white px-4 py-3 md:hidden">
          <form onSubmit={handleSearch} role="search">
            <div className="relative">
              <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71808D]" />
              <Input name="q" aria-label="Rechercher des produits et services" placeholder="Rechercher..." className="h-11 w-full border-[#E7E2D9] bg-[#F4F1EB] pl-10 text-sm" autoFocus />
            </div>
          </form>
        </div>
      )}

      {mobileMenuOpen && (
        <div id="mobile-primary-navigation" className="border-t border-[#E7E2D9] bg-white shadow-lg lg:hidden">
          <nav aria-label="Navigation mobile" className="container mx-auto space-y-1 px-4 py-4">
            {NAV_LINKS.map((link) => {
              const expanded = activeDropdown === link.path;
              return (
                <div key={link.path}>
                  {link.children ? (
                    <button type="button" aria-expanded={expanded} onClick={() => setActiveDropdown(expanded ? null : link.path)} className={`flex w-full items-center justify-between rounded-lg px-4 py-3 text-left text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D65B2A] ${
                      location.pathname.startsWith(link.path) ? 'bg-[#D65B2A]/10 text-[#D65B2A]' : 'text-[#596675] hover:bg-[#F1EEE8] hover:text-[#D65B2A]'
                    }`}>
                      {link.label}
                      <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                    </button>
                  ) : (
                    <Link to={link.path} onClick={closeMobileNavigation} className={`flex items-center rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
                      location.pathname.startsWith(link.path) ? 'bg-[#D65B2A]/10 text-[#D65B2A]' : 'text-[#596675] hover:bg-[#F1EEE8] hover:text-[#D65B2A]'
                    }`}>{link.label}</Link>
                  )}
                  {link.children && expanded && (
                    <div className="ml-3 mt-1 space-y-1 border-l-2 border-[#E7E2D9] pl-3">
                      {link.children.map((child) => (
                        <Link key={child.path} to={child.path} onClick={closeMobileNavigation} className="flex min-h-10 items-center rounded-lg px-3 py-2.5 text-sm text-[#71808D] transition-colors hover:bg-[#F1EEE8] hover:text-[#D65B2A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D65B2A]">
                          {child.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            <div className="mt-3 space-y-2 border-t border-[#E7E2D9] pt-3">
              <Link to={user ? '/profile' : '/login'} onClick={closeMobileNavigation}>
                <Button variant="outline" className="w-full border-[#E7E2D9] text-[#596675] hover:text-[#D65B2A]">
                  <User className="mr-2 h-4 w-4" />{user ? 'Mon profil' : 'S’inscrire / Connexion'}
                </Button>
              </Link>
              <Link to={publishPath} state={user ? undefined : { from: { pathname: '/dashboard' } }} onClick={closeMobileNavigation}>
                <Button className="mt-2 w-full bg-[#D65B2A] text-white hover:bg-[#B94A20]">
                  <PlusCircle className="mr-2 h-4 w-4" />Publier une annonce
                </Button>
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
