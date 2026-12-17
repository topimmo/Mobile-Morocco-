import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { SEO } from '@/components/SEO';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader as Loader2 } from 'lucide-react';
import RealTimeStats from '@/components/admin/RealTimeStats';
import AdList from '@/components/admin/AdList';
import NeighborhoodList from '@/components/admin/NeighborhoodList';
import SubscriptionList from '@/components/admin/SubscriptionList';
import { AdminModerationQueue } from '@/components/admin/AdminModerationQueue';
import { AdminUsersManagement } from '@/components/admin/AdminUsersManagement';
import { CommercialAdsManager } from '@/components/admin/CommercialAdsManager';
import { getPendingNeighborhoods, type PendingNeighborhood } from '@/lib/supabase/admin';
import { FeedbackInbox } from '@/components/admin/FeedbackInbox';
import { MerchantOutreachManager } from '@/components/admin/MerchantOutreachManager';

const commercialAdsEnabled = true; // Commercial ads workflow is now backed by the live Supabase review pipeline.

export function AdminDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const { language } = useLanguage();
  const ar = language === 'ar';
  const panelLanguage: 'ar' | 'fr' = ar ? 'ar' : 'fr';
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('outreach');
  const [neighborhoods, setNeighborhoods] = useState<PendingNeighborhood[]>([]);

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        navigate('/login', { state: { from: { pathname: '/admin' } } });
      } else if (user.profile?.role !== 'admin' && user.profile?.is_admin !== true) {
        navigate('/dashboard');
      }
    }
  }, [user, authLoading, navigate]);

  const fetchNeighborhoods = async () => {
    const pending = await getPendingNeighborhoods();
    setNeighborhoods(pending);
  };

  useEffect(() => {
    if (user?.profile?.role === 'admin' || user?.profile?.is_admin === true) {
      fetchNeighborhoods();
    }
  }, [user]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!user || (user.profile?.role !== 'admin' && user.profile?.is_admin !== true)) {
    return null;
  }

  return (
    <>
      <SEO
        title="Admin Dashboard - Mobile Morocco"
        description="Panel d'administration Mobile Morocco"
        noindex
      />
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="container mx-auto px-4 py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold">{ar ? 'لوحة تحكم الإدارة' : 'Tableau de bord Admin'}</h1>
            <p className="text-muted-foreground mt-2">{ar ? 'أدر منصة Mobile Morocco' : 'Gérez votre plateforme Mobile Morocco'}</p>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            <TabsList className={`grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-3 ${commercialAdsEnabled ? 'lg:grid-cols-9' : 'lg:grid-cols-8'}`} dir={ar ? 'rtl' : 'ltr'}>
              <TabsTrigger value="outreach">{ar ? 'استقطاب المحلات' : 'Prospection des commerces'}</TabsTrigger>
              <TabsTrigger value="stats">{ar ? 'الإحصائيات' : 'Statistiques'}</TabsTrigger>
              <TabsTrigger value="ads">{ar ? 'الإعلانات' : 'Publicités'}</TabsTrigger>
              <TabsTrigger value="neighborhoods">{ar ? 'الأحياء' : 'Quartiers'}</TabsTrigger>
              <TabsTrigger value="subscriptions">{ar ? 'الاشتراكات' : 'Abonnements'}</TabsTrigger>
              <TabsTrigger value="moderation">{ar ? 'المراجعة' : 'Modération'}</TabsTrigger>
              <TabsTrigger value="users">{ar ? 'المستخدمون' : 'Utilisateurs'}</TabsTrigger>
              {commercialAdsEnabled && <TabsTrigger value="commercial">{ar ? 'الإعلانات الممولة' : 'Publicités sponsorisées'}</TabsTrigger>}
              <TabsTrigger value="feedback">{ar ? 'ملاحظات المستخدمين' : 'Retours utilisateurs'}</TabsTrigger>
            </TabsList>

            <TabsContent value="stats">
              <Card>
                <CardHeader>
                  <CardTitle>{ar ? 'الإحصائيات الفعلية' : 'Statistiques réelles'}</CardTitle>
                </CardHeader>
                <CardContent>
                  <RealTimeStats language={panelLanguage} />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="ads">
              <Card>
                <CardHeader>
                  <CardTitle>{ar ? 'إدارة الإعلانات' : 'Gestion des publicités'}</CardTitle>
                </CardHeader>
                <CardContent>
                  <AdList isRTL={ar} />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="neighborhoods">
              <Card>
                <CardHeader>
                  <CardTitle>{ar ? 'إدارة الأحياء' : 'Gestion des quartiers'}</CardTitle>
                </CardHeader>
                <CardContent>
                  <NeighborhoodList 
                    neighborhoods={neighborhoods} 
                    onUpdate={fetchNeighborhoods}
                    language={language}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="subscriptions">
              <Card>
                <CardHeader>
                  <CardTitle>{ar ? 'إدارة الاشتراكات' : 'Gestion des abonnements'}</CardTitle>
                </CardHeader>
                <CardContent>
                  <SubscriptionList language={panelLanguage} />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="moderation">
              <AdminModerationQueue language={panelLanguage} />
            </TabsContent>

            <TabsContent value="users">
              <AdminUsersManagement language={panelLanguage} />
            </TabsContent>

            <TabsContent value="outreach">
              <Card><CardContent className="pt-6"><MerchantOutreachManager language={panelLanguage} /></CardContent></Card>
            </TabsContent>

            <TabsContent value="feedback">
              <Card><CardHeader><CardTitle>{ar ? 'ملاحظات ومشاكل المستخدمين' : 'Retours et problèmes utilisateurs'}</CardTitle></CardHeader><CardContent><FeedbackInbox /></CardContent></Card>
            </TabsContent>

            {commercialAdsEnabled && <TabsContent value="commercial">
              <CommercialAdsManager language={panelLanguage} />
            </TabsContent>}
          </Tabs>
        </div>
        <Footer />
      </div>
    </>
  );
}
