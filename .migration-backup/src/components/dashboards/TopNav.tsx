import { ChevronDown, LogOut, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useAuth } from '@/contexts/AuthContext';

interface TopNavProps { language: 'ar' | 'fr'; onLanguageChange: (lang: 'ar' | 'fr') => void }

export function TopNav({ language, onLanguageChange }: TopNavProps) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const ar = language === 'ar';
  const displayName = user?.profile?.display_name || user?.profile?.full_name || user?.email || (ar ? 'حسابي' : 'Mon compte');
  const initials = displayName.trim().slice(0, 2).toUpperCase();

  const handleSignOut = async () => {
    try { await signOut(); navigate('/login', { replace: true }); }
    catch (error) { console.error('Sign out failed:', error); }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E7E2D9] bg-white/90 shadow-[0_4px_20px_rgba(23,33,43,0.045)] backdrop-blur-xl">
      <div className={`flex min-h-[76px] items-center justify-between gap-3 px-4 py-3 sm:px-6 ${ar ? 'pr-16 lg:pr-6' : 'pl-16 lg:pl-6'}`} dir={ar ? 'rtl' : 'ltr'}>
        <div className="min-w-0"><p className={`mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground ${ar ? 'font-tajawal tracking-normal' : ''}`}>{ar ? 'مساحة العمل' : 'ESPACE DE TRAVAIL'}</p><h2 className={`truncate text-lg font-bold text-foreground sm:text-xl ${ar ? 'font-tajawal' : ''}`}>{ar ? `مرحباً، ${displayName}` : `Bonjour, ${displayName}`}</h2></div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Button variant="outline" size="sm" onClick={() => onLanguageChange(ar ? 'fr' : 'ar')} aria-label={ar ? 'Changer la langue' : 'تغيير اللغة'}><span className="font-mono-jet text-xs font-semibold">{ar ? 'FR' : 'AR'}</span></Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" className="gap-2 rounded-xl border border-[#E7E2D9] bg-white px-2.5 hover:bg-[#F4F0E8] sm:px-3"><span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-sm font-bold text-white">{initials}</span><ChevronDown className="h-4 w-4" /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="glass-card min-w-[190px] border-[#E7E2D9] bg-white shadow-xl">
              <DropdownMenuItem onClick={() => navigate('/profile')}><UserRound className="h-4 w-4 mr-2" />{ar ? 'الملف الشخصي' : 'Mon profil'}</DropdownMenuItem>
              <DropdownMenuItem onClick={() => void handleSignOut()} className="text-destructive"><LogOut className="h-4 w-4 mr-2" />{ar ? 'تسجيل الخروج' : 'Déconnexion'}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
