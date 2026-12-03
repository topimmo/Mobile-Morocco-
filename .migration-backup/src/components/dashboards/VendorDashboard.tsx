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

function DashboardContent({ language, activeView, accountType }: { language: 'ar' | 'fr'; activeView: DashboardView; accountType?: string }) {
  // Advertising tools are only available to advertiser accounts.
  if (activeView === 'ads' && accountType === 'advertiser') {
    return <AdsManager language={language} />;
  }

  // Default dashboard view - NO ADS displayed here (vendor dashboard stays clean)
  return (
    <>
      {/* Stats Overview */}
      <StatsOverview language={language} />
      
      {/* Quick Actions */}
      <QuickActions language={language} />
      
      {/* Main Content Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Recent Products - Takes 2 columns */}
        <div className="xl:col-span-2">
          <RecentProducts language={language} />
        </div>
        
        {/* Right Sidebar */}
        <div className="space-y-6">
          <SubscriptionWidget language={language} />
          <NotificationsFeed language={language} />
        </div>
      </div>
      
      {/* Performance Chart */}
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
