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
import { CommercialCampaignManager } from './CommercialCampaignManager';

const commercialAdsEnabled = true; // Commercial workflow is backed by verified Supabase tables and RPCs.
import { RepairShopManagement } from './RepairShopManagement';
import { SellerStoreManagement } from './SellerStoreManagement';
import { CreateItemForm } from './CreateItemForm';
import { BusinessBranchesManager } from './BusinessBranchesManager';
import { SellerAccountOverview } from './SellerAccountOverview';
import { RoleAccountOverview } from './RoleAccountOverview';

function resolveDashboardView(search: string): DashboardView {
  const candidate = new URLSearchParams(search).get('view');
  const allowed: DashboardView[] = ['dashboard', 'products', 'store', 'ads', 'subscription', 'support', ...(commercialAdsEnabled ? ['commercial' as DashboardView] : [])];
  return candidate && allowed.includes(candidate as DashboardView) ? candidate as DashboardView : 'dashboard';
}

function DashboardContent({ language, activeView, accountType }: { language: 'ar' | 'fr'; activeView: DashboardView; accountType?: string }) {
  const isArabic = language === 'ar';
  const [productsRefresh, setProductsRefresh] = useState(0);
  const allowedViews: Record<string, DashboardView[]> = {
    repair_shop: ['dashboard', 'products', 'subscription', 'support'],
    seller: ['dashboard', 'products', 'store', 'subscription', 'support'],
    technician: ['dashboard', 'subscription', 'support'],
    advertiser: ['dashboard', 'ads', ...(commercialAdsEnabled ? ['commercial' as DashboardView] : []), 'subscription', 'support'],
    visitor: ['dashboard', 'support'],
    user: ['dashboard', 'support'],
  };
  // A manually edited URL must never render an empty or unauthorized dashboard section.
  const view = allowedViews[accountType || '']?.includes(activeView) ? activeView : 'dashboard';

  // Each navigation item must render its own section, not the dashboard overview.
  if (view === 'commercial') {
    return accountType === 'advertiser' && commercialAdsEnabled
      ? <CommercialCampaignManager language={language} />
      : null;
  }

  if (view === 'ads') {
    return accountType === 'advertiser'
      ? <AdsManager language={language} />
      : null;
  }

  if (view === 'products') {
    if (accountType === 'repair_shop') return <RepairShopManagement language={language} />;
    return accountType === 'seller' ? <><CreateItemForm language={language} onCreated={() => setProductsRefresh(value => value + 1)} /><RecentProducts language={language} refreshKey={productsRefresh} /></> : null;
  }

  if (view === 'store') {
    if (accountType === 'repair_shop') return <RepairShopManagement language={language} />;
    return accountType === 'seller' ? <SellerStoreManagement language={language} /> : null;
  }

  if (view === 'subscription') return <SubscriptionWidget language={language} />;
  if (view === 'support') return <NotificationsFeed language={language} />;

  // Visitor accounts get a simple personal hub with safe browsing shortcuts.
  if (accountType === 'visitor' || accountType === 'user') {
    return (
        <div className="space-y-6"><RoleAccountOverview language={language} accountType={accountType || 'visitor'} />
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
        </section></div>
    );
  }

  // Main overview is shared only by professional accounts that manage products.
  if (accountType === 'technician') {
    return <><RoleAccountOverview language={language} accountType="technician" /><TechnicianServicesManagement language={language} /><BusinessBranchesManager language={language} /></>;
  }

  if (accountType === 'advertiser') {
    return (
      <>
        <RoleAccountOverview language={language} accountType="advertiser" />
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
        <RoleAccountOverview language={language} accountType="repair_shop" />
        <RepairShopManagement language={language} />
        <BusinessBranchesManager language={language} />
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <SubscriptionWidget language={language} />
          <NotificationsFeed language={language} />
        </div>
      </>
    );
  }

  return (
    <>
      {accountType === 'seller' && <SellerAccountOverview language={language} />}
      <SellerStoreManagement language={language} />
      <BusinessBranchesManager language={language} />
      <CreateItemForm language={language} onCreated={() => setProductsRefresh(value => value + 1)} />
      <RecentProducts language={language} refreshKey={productsRefresh} />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <SubscriptionWidget language={language} />
        <NotificationsFeed language={language} />
      </div>
    </>
  );
}

export default function VendorDashboard() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate('/login', { replace: true, state: { from: { pathname: '/dashboard' } } });
      return;
    }

    const profile = user.profile;
    if (profile?.role === 'admin' || profile?.is_admin === true) {
      navigate('/admin', { replace: true });
      return;
    }

  }, [user, loading, navigate]);

  const [language, setLanguage] = useState<'ar' | 'fr'>('fr');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeView, setActiveView] = useState<DashboardView>(() => resolveDashboardView(location.search));

  useEffect(() => {
    setActiveView(resolveDashboardView(location.search));
  }, [location.search]);

  const handleViewChange = (view: DashboardView) => {
    setActiveView(view);
    navigate(view === 'dashboard' ? '/dashboard' : `/dashboard?view=${view}`, { replace: true });
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!user.profile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <section className="glass-card w-full max-w-lg rounded-2xl p-6 sm:p-8 text-center space-y-4">
          <h1 className="text-xl font-semibold">{language === 'ar' ? 'تعذر تحميل بيانات الحساب' : 'Profil du compte indisponible'}</h1>
          <p className="text-sm text-muted-foreground">
            {language === 'ar'
              ? 'تم تسجيل دخولك، لكن لم نعثر على ملف الحساب المرتبط به. سجّل الخروج ثم حاول مجدداً، وإذا استمرت المشكلة تواصل مع الدعم.'
              : 'Votre session est active, mais le profil associé est introuvable. Déconnectez-vous puis réessayez. Si le problème persiste, contactez le support.'}
          </p>
          <button
            type="button"
            className="inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-primary-foreground font-medium"
            onClick={() => { void signOut().then(() => navigate('/login', { replace: true })).catch((error) => console.error('Sign out failed:', error)); }}
          >
            {language === 'ar' ? 'تسجيل الخروج' : 'Se déconnecter'}
          </button>
        </section>
      </div>
    );
  }

  const allowedTypes = ['repair_shop', 'seller', 'technician', 'advertiser', 'visitor'];
  const legacyProfessionalRole = user.profile.role === 'merchant' || user.profile.role === 'agent' || user.profile.role === 'user';
  if (!allowedTypes.includes(user.profile.user_type || '') && !legacyProfessionalRole) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <section className="glass-card w-full max-w-lg rounded-2xl p-6 text-center space-y-3">
          <h1 className="text-xl font-semibold">{language === 'ar' ? 'نوع الحساب غير معروف' : 'Type de compte non reconnu'}</h1>
          <p className="text-sm text-muted-foreground">{language === 'ar' ? 'يرجى التواصل مع الدعم لمراجعة إعدادات الحساب.' : 'Contactez le support pour vérifier la configuration de votre compte.'}</p>
        </section>
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-background grid-pattern ${language === 'ar' ? 'rtl' : 'ltr'}`}>
      <Sidebar 
        collapsed={sidebarCollapsed} 
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
        language={language}
        activeView={activeView}
        onViewChange={handleViewChange}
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
