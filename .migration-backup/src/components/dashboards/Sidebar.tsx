import { LayoutDashboard, Package, Store, Wrench, CreditCard, MessageSquare, ChevronLeft, Menu, Megaphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { USER_TYPES, type UserType } from '@/types/user';

export type DashboardView = 'dashboard' | 'products' | 'store' | 'services' | 'analytics' | 'subscription' | 'support' | 'ads' | 'commercial';

const commercialAdsEnabled = import.meta.env.VITE_COMMERCIAL_ADS_ENABLED !== 'false';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  language: 'ar' | 'fr';
  activeView?: DashboardView;
  onViewChange?: (view: DashboardView) => void;
}

const baseItems = {
  fr: [
    { icon: LayoutDashboard, label: 'Tableau de bord', view: 'dashboard' as DashboardView },
    { icon: Package, label: 'Produits', view: 'products' as DashboardView },
    { icon: Megaphone, label: 'Publicités', view: 'ads' as DashboardView },
    ...(commercialAdsEnabled ? [{ icon: Megaphone, label: 'Publicités sponsorisées', view: 'commercial' as DashboardView }] : []),
    { icon: Store, label: 'Profil du magasin', view: 'store' as DashboardView },
    { icon: Wrench, label: 'Services de réparation', view: 'services' as DashboardView },
        { icon: CreditCard, label: 'Abonnement', view: 'subscription' as DashboardView },
    { icon: MessageSquare, label: 'Notifications', view: 'support' as DashboardView },
  ],
  ar: [
    { icon: LayoutDashboard, label: 'لوحة القيادة', view: 'dashboard' as DashboardView },
    { icon: Package, label: 'المنتجات', view: 'products' as DashboardView },
    { icon: Megaphone, label: 'الإعلانات', view: 'ads' as DashboardView },
    ...(commercialAdsEnabled ? [{ icon: Megaphone, label: 'الإعلانات الممولة', view: 'commercial' as DashboardView }] : []),
    { icon: Store, label: 'ملف النشاط التجاري', view: 'store' as DashboardView },
    { icon: Wrench, label: 'خدمات الإصلاح', view: 'services' as DashboardView },
        { icon: CreditCard, label: 'الاشتراك', view: 'subscription' as DashboardView },
    { icon: MessageSquare, label: 'الإشعارات', view: 'support' as DashboardView },
  ],
};

const viewsByAccountType: Record<UserType, DashboardView[]> = {
  repair_shop: ['dashboard', 'products', 'store', 'services', 'subscription', 'support'],
  seller: ['dashboard', 'products', 'store', 'subscription', 'support'],
  technician: ['dashboard', 'store', 'services', 'subscription', 'support'],
  advertiser: ['dashboard', 'ads', ...(commercialAdsEnabled ? ['commercial' as DashboardView] : []), 'subscription', 'support'],
  visitor: ['dashboard', 'support'],
};

function getAccountTypeLabel(type: string | null | undefined, language: 'ar' | 'fr') {
  if (!type || !(type in USER_TYPES)) return language === 'ar' ? 'حساب مهني' : 'Compte professionnel';
  return USER_TYPES[type as UserType].label[language];
}

function SidebarContent({ language, collapsed = false, activeView = 'dashboard', onViewChange, items, displayName, accountLabel }: {
  language: 'ar' | 'fr';
  collapsed?: boolean;
  activeView?: DashboardView;
  onViewChange?: (view: DashboardView) => void;
  items: typeof baseItems.fr;
  displayName: string;
  accountLabel: string;
}) {
  return (
    <div className="flex flex-col h-full p-6">
      <div className="flex items-center justify-between mb-12">
        {!collapsed && <h1 className="text-2xl font-grotesk font-bold text-primary">Mobile Maroc</h1>}
      </div>
      <nav className="flex-1 space-y-2">
        {items.map((item) => (
          <button
            key={item.view}
            onClick={() => onViewChange?.(item.view)}
            aria-current={activeView === item.view ? 'page' : undefined}
            className={`w-full flex items-center gap-4 px-4 py-3 rounded-lg transition-all duration-200 ${
              activeView === item.view
                ? 'bg-primary text-white shadow-lg shadow-primary/20'
                : 'text-muted-foreground hover:bg-white/5 hover:text-foreground'
            }`}
          >
            <item.icon className="h-5 w-5 flex-shrink-0" />
            {!collapsed && <span className={`font-outfit text-sm ${language === 'ar' ? 'font-tajawal' : ''}`}>{item.label}</span>}
          </button>
        ))}
      </nav>
      {!collapsed && (
        <div className="pt-6 border-t border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-bold">
              {displayName.slice(0, 2).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className={`text-sm font-medium truncate ${language === 'ar' ? 'font-tajawal' : ''}`}>{displayName}</p>
              <p className="text-xs text-muted-foreground truncate">{accountLabel}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function Sidebar({ collapsed, onToggle, language, activeView = 'dashboard', onViewChange }: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuth();
  const accountType = (user?.profile?.user_type || (user?.profile?.role === 'merchant' ? 'seller' : user?.profile?.role === 'agent' ? 'technician' : user?.profile?.role === 'user' ? 'visitor' : undefined)) as UserType | undefined;
  const allowedViews = accountType ? (viewsByAccountType[accountType] || []) : [];
  const items = baseItems[language]
    .filter((item) => allowedViews.includes(item.view) && (item.view !== 'commercial' || commercialAdsEnabled))
    .map((item) => {
      if (accountType !== 'repair_shop') return item;
      if (item.view === 'products') return { ...item, label: language === 'ar' ? 'محلات الإصلاح' : 'Ateliers de réparation' };
      return item;
    });
  const displayName = user?.profile?.display_name || user?.profile?.full_name || user?.email || 'Mobile Maroc';
  const accountLabel = getAccountTypeLabel(accountType, language);

  const handleViewChange = (view: DashboardView) => {
    if (!allowedViews.includes(view)) return;
    onViewChange?.(view);
    setMobileOpen(false);
  };

  return (
    <>
      <div className={`lg:hidden fixed top-4 z-50 ${language === 'ar' ? 'right-4' : 'left-4'}`}>
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" className="glass-card border-white/10 hover:bg-white/10">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side={language === 'ar' ? 'right' : 'left'} className="glass-card border-white/10 p-0 w-[280px]">
            <SidebarContent language={language} activeView={activeView} onViewChange={handleViewChange} items={items} displayName={displayName} accountLabel={accountLabel} />
          </SheetContent>
        </Sheet>
      </div>
      <aside className={`hidden lg:block fixed top-0 ${language === 'ar' ? 'right-0' : 'left-0'} h-screen glass-card border-r border-white/10 transition-all duration-300 z-50 ${collapsed ? 'w-[72px]' : 'w-[280px]'}`}>
        <div className="flex flex-col h-full p-6">
          <div className="flex items-center justify-between mb-12">
            {!collapsed && <h1 className="text-2xl font-grotesk font-bold text-primary">Mobile Maroc</h1>}
            <Button variant="ghost" size="icon" onClick={onToggle} className="hover:bg-white/10" aria-label={language === 'ar' ? 'طي القائمة' : 'Réduire le menu'}>
              <ChevronLeft className={`h-5 w-5 transition-transform ${collapsed ? 'rotate-180' : ''} ${language === 'ar' ? 'rotate-180' : ''}`} />
            </Button>
          </div>
          <nav className="flex-1 space-y-2">
            {items.map((item) => (
              <button
                key={item.view}
                onClick={() => handleViewChange(item.view)}
                aria-current={activeView === item.view ? 'page' : undefined}
                className={`w-full flex items-center gap-4 px-4 py-3 rounded-lg transition-all duration-200 ${
                  activeView === item.view
                    ? 'bg-primary text-white shadow-lg shadow-primary/20'
                    : 'text-muted-foreground hover:bg-white/5 hover:text-foreground'
                }`}
              >
                <item.icon className="h-5 w-5 flex-shrink-0" />
                {!collapsed && <span className={`font-outfit text-sm ${language === 'ar' ? 'font-tajawal' : ''}`}>{item.label}</span>}
              </button>
            ))}
          </nav>
          {!collapsed && (
            <div className="pt-6 border-t border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-bold">{displayName.slice(0, 2).toUpperCase()}</div>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium truncate ${language === 'ar' ? 'font-tajawal' : ''}`}>{displayName}</p>
                  <p className="text-xs text-muted-foreground truncate">{accountLabel}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
