import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Search, Menu, X, CirclePlus as PlusCircle, ChevronDown, Bell, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const NAV_LINKS = {
  ar: [
    { path: '/phones', label: 'المنتجات', children: [
      { path: '/phones', label: 'الهواتف الذكية' }, { path: '/computers', label: 'الحواسيب' },
      { path: '/phone-parts', label: 'قطع غيار الهواتف' }, { path: '/computer-parts', label: 'قطع غيار الحواسيب' },
      { path: '/equipment', label: 'الإكسسوارات والمعدات' },
    ]},
    { path: '/repair/phones', label: 'الخدمات', children: [
      { path: '/repair/phones', label: 'إصلاح الهواتف' }, { path: '/repair/computers', label: 'إصلاح الحواسيب' },
      { path: '/repair-shops', label: 'محلات الإصلاح' },
    ]},
    { path: '/stores', label: 'المتاجر' },
  ],
  fr: [
    { path: '/phones', label: 'Produits', children: [
      { path: '/phones', label: 'Smartphones' }, { path: '/computers', label: 'Ordinateurs' },
      { path: '/phone-parts', label: 'Pièces Téléphones' }, { path: '/computer-parts', label: 'Pièces Ordinateurs' },
      { path: '/equipment', label: 'Accessoires et équipements' },
    ]},
    { path: '/repair/phones', label: 'Services', children: [
      { path: '/repair/phones', label: 'Réparation Téléphones' }, { path: '/repair/computers', label: 'Réparation Ordinateurs' },
      { path: '/repair-shops', label: 'Ateliers de réparation' },
    ]},
    { path: '/stores', label: 'Boutiques' },
  ],
  en: [
    { path: '/phones', label: 'Products', children: [
      { path: '/phones', label: 'Smartphones' }, { path: '/computers', label: 'Computers' },
      { path: '/phone-parts', label: 'Phone Parts' }, { path: '/computer-parts', label: 'Computer Parts' },
      { path: '/equipment', label: 'Accessories & Equipment' },
    ]},
    { path: '/repair/phones', label: 'Services', children: [
      { path: '/repair/phones', label: 'Phone Repair' }, { path: '/repair/computers', label: 'Computer Repair' },
      { path: '/repair-shops', label: 'Repair Shops' },
    ]},
    { path: '/stores', label: 'Stores' },
  ],
};

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { language, isRTL, setLanguage } = useLanguage();
  const navLinks = NAV_LINKS[language];
  const copy = language === 'ar'
    ? { search: 'ابحث عن المنتجات والخدمات...', searchLabel: 'بحث', openMenu: 'فتح القائمة', closeMenu: 'إغلاق القائمة', notifications: 'الإشعارات', profile: 'الملف الشخصي', login: 'تسجيل الدخول', register: 'التسجيل / الدخول', publish: 'أضف إعلاناً', language: 'اللغة' }
    : language === 'en'
      ? { search: 'Search products and services...', searchLabel: 'Search', openMenu: 'Open menu', closeMenu: 'Close menu', notifications: 'Notifications', profile: 'Profile', login: 'Login', register: 'Register / Login', publish: 'Post an Ad', language: 'Language' }
      : { search: 'Rechercher produits, services...', searchLabel: 'Rechercher', openMenu: 'Ouvrir le menu', closeMenu: 'Fermer le menu', notifications: 'Notifications', profile: 'Mon profil', login: 'Connexion', register: 'S’inscrire / Connexion', publish: 'Publier une annonce', language: 'Langue' };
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
    <header dir={isRTL ? "rtl" : "ltr"} className="sticky top-0 z-50 border-b border-[#E7E2D9] bg-white/95 backdrop-blur-xl">
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between gap-4">
          <Link to="/" aria-label="Mobile Morocco - Accueil" className="flex items-center gap-2.5 flex-shrink-0">
            <img src="/brand-mark.svg" alt="" className="h-10 w-10 object-contain" />
            <span className="font-grotesk text-[17px] sm:text-lg font-bold tracking-tight text-[#17212B]">
              Mobile<span className="text-[#D65B2A]"> Morocco</span>
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => (
              <div key={link.path} className="relative" onMouseEnter={() => link.children && setActiveDropdown(link.path)} onMouseLeave={() => setActiveDropdown(null)} onFocus={() => link.children && setActiveDropdown(link.path)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setActiveDropdown(null); }}>
                <Link to={link.path} className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  location.pathname.startsWith(link.path) ? 'text-[#D65B2A] bg-[#D65B2A]/10' : 'text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8]'
                }`}>
                  {link.label}
                  {link.children && <ChevronDown className="h-3.5 w-3.5" />}
                </Link>
                {link.children && activeDropdown === link.path && (
                  <div className="absolute top-full start-0 mt-1 w-56 rounded-xl border border-[#E7E2D9] bg-white/98 backdrop-blur-xl shadow-2xl overflow-hidden">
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
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71808D]" />
              <Input name="q" placeholder={copy.search} className="w-full ps-10 h-10 bg-[#F4F1EB] border-[#E7E2D9] text-sm placeholder:text-[#71808D] focus:border-[#D65B2A]/50 focus:ring-[#D65B2A]/20" />
            </div>
          </form>

          <div className="flex items-center gap-2">
            <label className="hidden sm:flex items-center rounded-lg border border-[#E7E2D9] px-2 py-1.5 text-xs text-[#596675]">
              <span className="sr-only">{copy.language}</span>
              <select value={language} onChange={event => setLanguage(event.target.value as 'ar' | 'fr' | 'en')} aria-label={copy.language} className="bg-transparent outline-none">
                <option value="ar">العربية</option><option value="fr">FR</option><option value="en">EN</option>
              </select>
            </label>

            <button onClick={() => setSearchOpen(!searchOpen)} aria-label={copy.searchLabel} className="md:hidden flex h-9 w-9 items-center justify-center rounded-lg text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8] transition-colors"><Search className="h-5 w-5" /></button>
            <button type="button" onClick={() => navigate(user ? '/dashboard?view=support' : '/login', user ? undefined : { state: { from: { pathname: '/dashboard' } } })} aria-label={copy.notifications} className="flex h-9 w-9 items-center justify-center rounded-lg text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8] transition-colors">
              <Bell className="h-5 w-5" />
            </button>
            <Link to={user ? '/profile' : '/login'} aria-label={user ? copy.profile : copy.login} className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8] transition-colors"><User className="h-5 w-5" /></Link>
            <Link to={publishPath} state={user ? undefined : { from: { pathname: '/dashboard' } }}>
              <Button size="sm" className="bg-[#D65B2A] hover:bg-[#B94A20] text-white font-medium shadow-sm gap-1.5"><PlusCircle className="h-4 w-4" /><span className="hidden sm:inline">{copy.publish}</span></Button>
            </Link>
            <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label={mobileMenuOpen ? copy.closeMenu : copy.openMenu} className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8] transition-colors">{mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
          </div>
        </div>
      </div>

      {searchOpen && (
        <div className="md:hidden border-t border-[#E7E2D9] px-4 py-3 bg-white/95 backdrop-blur-xl">
          <form onSubmit={handleSearch}><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71808D]" /><Input name="q" placeholder={copy.search} className="w-full pl-10 h-10 bg-[#F4F1EB] border-[#E7E2D9] text-sm" autoFocus /></div></form>
        </div>
      )}

      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#E7E2D9] bg-white/98 backdrop-blur-xl">
          <nav className="container mx-auto px-4 py-4 space-y-1">
            {navLinks.map((link) => (
              <div key={link.path}>
                <Link to={link.path} onClick={() => !link.children && setMobileMenuOpen(false)} className={`flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                  location.pathname.startsWith(link.path) ? 'text-[#D65B2A] bg-[#D65B2A]/10' : 'text-[#596675] hover:text-[#D65B2A] hover:bg-[#F1EEE8]'
                }`}>{link.label}{link.children && <ChevronDown className="h-4 w-4" />}</Link>
                {link.children && <div className="ms-4 space-y-1 mt-1">{link.children.map((child) => <Link key={child.path} to={child.path} onClick={() => setMobileMenuOpen(false)} className="flex items-center px-4 py-2.5 rounded-lg text-sm text-[#71808D] hover:text-[#D65B2A] hover:bg-[#F1EEE8] transition-colors">{child.label}</Link>)}</div>}
              </div>
            ))}
            <div className="pt-3 border-t border-[#E7E2D9] mt-3">
              <label className="flex items-center justify-between gap-3 px-4 py-2 text-sm text-[#596675]">
                <span>{copy.language}</span>
                <select value={language} onChange={event => setLanguage(event.target.value as 'ar' | 'fr' | 'en')} aria-label={copy.language} className="rounded-md border border-[#E7E2D9] bg-white px-3 py-2">
                  <option value="ar">العربية</option><option value="fr">Français</option><option value="en">English</option>
                </select>
              </label>
            </div>
            <div className="pt-3 border-t border-[#E7E2D9] mt-3 space-y-2">
              <Link to={user ? '/profile' : '/login'} onClick={() => setMobileMenuOpen(false)}><Button variant="outline" className="w-full border-[#E7E2D9] text-[#596675] hover:text-[#D65B2A]"><User className="h-4 w-4 me-2" />{user ? copy.profile : copy.register}</Button></Link>
              <Link to={publishPath} state={user ? undefined : { from: { pathname: '/dashboard' } }} onClick={() => setMobileMenuOpen(false)}><Button className="w-full bg-[#D65B2A] hover:bg-[#B94A20] text-white mt-2"><PlusCircle className="h-4 w-4 mr-2" />{copy.publish}</Button></Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
