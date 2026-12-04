import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Loader as Loader2 } from 'lucide-react';
import { Sidebar, DashboardView } from './Sidebar';
import { TopNav } from './TopNav';
import { StatsOverview } from './StatsOverview';
import { QuickActions } from './QuickActions';
import { RecentProducts } from './RecentProducts';
import { SubscriptionWidget } from './SubscriptionWidget';
import { NotificationsFeed } from './NotificationsFeed';
import { PerformanceChart } from './PerformanceChart';
import { AdsManager } from './AdsManager';
import { RepairShopManagement } from './RepairShopManagement';

function DashboardContent({ language, activeView, accountType }: { language: 'ar' | 'fr'; activeView: DashboardView; accountType?: string }) {
  const isArabic = language === 'ar';
  const canManageProducts = accountType === 'repair_shop' || accountType === 'seller';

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
    if (accountType !== 'seller') return null;
    return (
      <section className="glass-card rounded-xl p-6">
        <h2 className={`text-xl font-semibold mb-2 ${isArabic ? 'font-tajawal text-right' : ''}`}>
          {isArabic ? 'ملف المتجر' : 'Profil du magasin'}
        </h2>
        <p className={`text-sm text-muted-foreground ${isArabic ? 'font-tajawal text-right' : ''}`}>
          {isArabic
            ? 'إدارة معلومات نشاطك التجاري وبيانات المتجر.'
            : 'Consultez et gérez les informations de votre activité et de votre magasin.'}
        </p>
      </section>
    );
  }

  if (activeView === 'analytics') return <PerformanceChart language={language} />;
  if (activeView === 'subscription') return <SubscriptionWidget language={language} />;
  if (activeView === 'support') return <NotificationsFeed language={language} />;

  // Main overview is shared only by professional accounts that manage products.
  if (accountType === 'technician') {
    return (
      <>
        <section className="glass-card rounded-xl p-6">
          <h2 className={`text-xl font-semibold mb-2 ${isArabic ? 'font-tajawal text-right' : ''}`}>
            {isArabic ? 'مساحة عمل التقني' : 'Espace de travail du technicien'}
          </h2>
          <p className={`text-sm text-muted-foreground ${isArabic ? 'font-tajawal text-right' : ''}`}>
            {isArabic
              ? 'تابع نشاطك وإشعاراتك من لوحة التقني.'
              : 'Suivez votre activité et vos notifications depuis votre espace technicien.'}
          </p>
        </section>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <PerformanceChart language={language} />
          <NotificationsFeed language={language} />
        </div>
      </>
    );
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
        <PerformanceChart language={language} />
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
      <StatsOverview language={language} />
      <QuickActions language={language} />
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2"><RecentProducts language={language} /></div>
        <div className="space-y-6">
          <SubscriptionWidget language={language} />
          <NotificationsFeed language={language} />
        </div>
      </div>
      <PerformanceChart language={language} />
    </>
  );
}

export default function VendorDashboard() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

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

    const allowedTypes = ['repair_shop', 'seller', 'technician', 'advertiser'];
    const legacyProfessionalRole = profile?.role === 'merchant' || profile?.role === 'agent';
    if (!allowedTypes.includes(profile?.user_type || '') && !legacyProfessionalRole) {
      navigate('/', { replace: true });
    }
  }, [user, loading, navigate]);

  const [language, setLanguage] = useState<'ar' | 'fr'>('fr');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeView, setActiveView] = useState<DashboardView>('dashboard');

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  const allowedTypes = ['repair_shop', 'seller', 'technician', 'advertiser'];
  const legacyProfessionalRole = user.profile?.role === 'merchant' || user.profile?.role === 'agent';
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
          <DashboardContent language={language} activeView={activeView} accountType={user.profile?.user_type || (user.profile?.role === 'merchant' ? 'seller' : user.profile?.role === 'agent' ? 'technician' : undefined)} />
        </main>
      </div>
    </div>
  );
}
