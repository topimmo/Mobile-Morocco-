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
    <header className="sticky top-0 z-40 glass-card border-b border-white/10 backdrop-blur-xl">
      <div className={`flex items-center justify-between px-6 py-4 ${ar ? 'pr-16 lg:pr-6' : 'pl-16 lg:pl-6'}`}>
        <div><h2 className={`text-xl font-bold ${ar ? 'font-tajawal' : ''}`}>{displayName}</h2><p className="text-sm text-muted-foreground">{ar ? 'مرحباً بعودتك' : 'Bienvenue'}</p></div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => onLanguageChange(ar ? 'fr' : 'ar')} aria-label={ar ? 'Changer la langue' : 'تغيير اللغة'}><span className="font-mono-jet text-xs font-semibold">{ar ? 'FR' : 'AR'}</span></Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" className="gap-2 hover:bg-white/10"><span className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white text-sm font-bold">{initials}</span><ChevronDown className="h-4 w-4" /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="glass-card border-white/10">
              <DropdownMenuItem onClick={() => navigate('/profile')}><UserRound className="h-4 w-4 mr-2" />{ar ? 'الملف الشخصي' : 'Mon profil'}</DropdownMenuItem>
              <DropdownMenuItem onClick={() => void handleSignOut()} className="text-destructive"><LogOut className="h-4 w-4 mr-2" />{ar ? 'تسجيل الخروج' : 'Déconnexion'}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
