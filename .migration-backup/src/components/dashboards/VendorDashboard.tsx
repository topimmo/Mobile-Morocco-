import { useEffect, useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Loader as Loader2 } from 'lucide-react';
import { Sidebar, DashboardView } from './Sidebar';
import { TopNav } from './TopNav';
import { RecentProducts } from './RecentProducts';
import { SubscriptionWidget } from './SubscriptionWidget';
import { NotificationsFeed } from './NotificationsFeed';
import { TechnicianServicesManagement } from './TechnicianServicesManagement';
import { AdsManager } from './AdsManager';
import { RepairShopManagement } from './RepairShopManagement';
import { SellerStoreManagement } from './SellerStoreManagement';

function DashboardContent({ language, activeView, accountType }: { language: 'ar' | 'fr'; activeView: DashboardView; accountType?: string }) {
  const isArabic = language === 'ar';

  // Each navigation item must render its own section, not the dashboard overview.
  if (activeView === 'ads') {
    return accountType === 'advertiser'
      ? <AdsManager language={language} />
      : null;
  }

  if (activeView === 'products') {
    if (accountType === 'repair_shop') return <RepairShopManagement language={language} />;
    return accountType === 'seller' ? <RecentProducts language={language} /> : null;
  }

  if (activeView === 'store') {
    if (accountType === 'repair_shop') return <RepairShopManagement language={language} />;
    return accountType === 'seller' ? <SellerStoreManagement language={language} /> : null;
  }

  if (activeView === 'subscription') return <SubscriptionWidget language={language} />;
  if (activeView === 'support') return <NotificationsFeed language={language} />;

  // Visitor accounts get a simple personal hub with safe browsing shortcuts.
  if (accountType === 'visitor' || accountType === 'user') {
    return activeView === 'support'
      ? <NotificationsFeed language={language} />
      : (
        <section className="glass-card rounded-xl p-6 space-y-5">
          <div>
            <h2 className={`text-xl font-semibold mb-2 ${isArabic ? 'font-tajawal text-right' : ''}`}>
              {isArabic ? 'مساحتك الشخصية' : 'Mon espace personnel'}
            </h2>
            <p className={`text-sm text-muted-foreground ${isArabic ? 'font-tajawal text-right' : ''}`}>
              {isArabic ? 'يمكنك متابعة حسابك واستكشاف إعلانات وخدمات Mobile Morocco.' : 'Gérez votre compte et explorez les annonces et services Mobile Morocco.'}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link to="/phones" className="rounded-lg border border-white/10 p-4 hover:border-primary/50 transition-colors">
              <span className="font-medium">{isArabic ? 'استكشاف المنتجات' : 'Explorer les produits'}</span>
              <p className="text-sm text-muted-foreground mt-1">{isArabic ? 'الهواتف والقطع والمعدات' : 'Téléphones, pièces et équipements'}</p>
            </Link>
            <Link to="/repair/phones" className="rounded-lg border border-white/10 p-4 hover:border-primary/50 transition-colors">
              <span className="font-medium">{isArabic ? 'خدمات الإصلاح' : 'Services de réparation'}</span>
              <p className="text-sm text-muted-foreground mt-1">{isArabic ? 'ابحث عن خدمات الصيانة' : 'Trouvez des services près de vous'}</p>
            </Link>
            <Link to="/stores" className="rounded-lg border border-white/10 p-4 hover:border-primary/50 transition-colors">
              <span className="font-medium">{isArabic ? 'المتاجر' : 'Boutiques'}</span>
              <p className="text-sm text-muted-foreground mt-1">{isArabic ? 'اكتشف البائعين والمتاجر' : 'Découvrez les vendeurs et magasins'}</p>
            </Link>
            <Link to="/profile" className="rounded-lg border border-white/10 p-4 hover:border-primary/50 transition-colors">
              <span className="font-medium">{isArabic ? 'إعدادات حسابي' : 'Paramètres de mon compte'}</span>
              <p className="text-sm text-muted-foreground mt-1">{isArabic ? 'تحديث معلوماتك وأمانك' : 'Modifiez vos informations et votre sécurité'}</p>
            </Link>
          </div>
        </section>
      );
  }

  // Main overview is shared only by professional accounts that manage products.
  if (accountType === 'technician') {
    return <TechnicianServicesManagement language={language} />;
  }

  if (accountType === 'advertiser') {
    return (
      <>
        <section className="glass-card rounded-xl p-6">
          <h2 className={`text-xl font-semibold mb-2 ${isArabic ? 'font-tajawal text-right' : ''}`}>
            {isArabic ? 'مساحة المعلن' : 'Espace annonceur'}
          </h2>
          <p className={`text-sm text-muted-foreground ${isArabic ? 'font-tajawal text-right' : ''}`}>
            {isArabic
              ? 'تابع أداء حملاتك الإعلانية وأدر إعلاناتك من قسم الإعلانات.'
              : 'Suivez les performances de vos campagnes et gérez vos annonces dans la section Publicités.'}
          </p>
        </section>
        <NotificationsFeed language={language} />
      </>
    );
  }

  if (accountType === 'repair_shop') {
    return (
      <>
        <RepairShopManagement language={language} />
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <SubscriptionWidget language={language} />
          <NotificationsFeed language={language} />
        </div>
      </>
    );
  }

  return (
    <>
      <SellerStoreManagement language={language} />
      <RecentProducts language={language} />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <SubscriptionWidget language={language} />
        <NotificationsFeed language={language} />
      </div>
    </>
  );
}

export default function VendorDashboard() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate('/login', { replace: true, state: { from: { pathname: '/dashboard' } } });
      return;
    }

    if (!user.profile) {
      navigate('/', { replace: true });
      return;
    }

    const profile = user.profile;
    if (profile?.role === 'admin' || profile?.is_admin === true) {
      navigate('/admin', { replace: true });
      return;
    }

    const allowedTypes = ['repair_shop', 'seller', 'technician', 'advertiser', 'visitor'];
    const legacyProfessionalRole = profile?.role === 'merchant' || profile?.role === 'agent';
    if (!allowedTypes.includes(profile?.user_type || '') && !legacyProfessionalRole) {
      navigate('/', { replace: true });
    }
  }, [user, loading, navigate]);

  const [language, setLanguage] = useState<'ar' | 'fr'>('fr');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeView, setActiveView] = useState<DashboardView>(() => new URLSearchParams(location.search).get('view') === 'support' ? 'support' : 'dashboard');

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  const allowedTypes = ['repair_shop', 'seller', 'technician', 'advertiser', 'visitor'];
  const legacyProfessionalRole = user.profile?.role === 'merchant' || user.profile?.role === 'agent' || user.profile?.role === 'user';
  if (!allowedTypes.includes(user.profile?.user_type || '') && !legacyProfessionalRole) return null;

  return (
    <div className={`min-h-screen bg-background grid-pattern ${language === 'ar' ? 'rtl' : 'ltr'}`}>
      <Sidebar 
        collapsed={sidebarCollapsed} 
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
        language={language}
        activeView={activeView}
        onViewChange={setActiveView}
      />
      
      <div className={`transition-all duration-300 ${language === 'ar' ? 'lg:mr-[280px]' : 'lg:ml-[280px]'} ${sidebarCollapsed && language !== 'ar' ? 'lg:ml-[72px]' : ''} ${sidebarCollapsed && language === 'ar' ? 'lg:mr-[72px]' : ''}`}>
        <TopNav 
          language={language} 
          onLanguageChange={setLanguage}
        />
        
        <main className="p-4 md:p-6 lg:p-12 space-y-8 lg:space-y-12">
          <DashboardContent language={language} activeView={activeView} accountType={user.profile?.user_type || (user.profile?.role === 'merchant' ? 'seller' : user.profile?.role === 'agent' ? 'technician' : user.profile?.role === 'user' ? 'visitor' : undefined)} />
        </main>
      </div>
    </div>
  );
}
