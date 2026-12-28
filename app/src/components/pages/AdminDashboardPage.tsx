import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Building2,
  CreditCard,
  ExternalLink,
  LayoutDashboard,
  MapPin,
  Megaphone,
  MessageSquare,
  ShieldCheck,
  Store,
  Users,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { SEO } from '@/components/SEO';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { Loader as Loader2 } from 'lucide-react';
import { getPendingNeighborhoods, type PendingNeighborhood } from '@/lib/supabase/admin';

const commercialAdsEnabled = true;

// Keep expensive admin sections split into separate chunks.
const RealTimeStats = lazy(() => import('@/components/admin/RealTimeStats'));
const AdList = lazy(() => import('@/components/admin/AdList'));
const NeighborhoodList = lazy(() => import('@/components/admin/NeighborhoodList'));
const SubscriptionList = lazy(() => import('@/components/admin/SubscriptionList'));
const AdminModerationQueue = lazy(() => import('@/components/admin/AdminModerationQueue').then(m => ({ default: m.AdminModerationQueue })));
const AdminUsersManagement = lazy(() => import('@/components/admin/AdminUsersManagement').then(m => ({ default: m.AdminUsersManagement })));
const CommercialAdsManager = lazy(() => import('@/components/admin/CommercialAdsManager').then(m => ({ default: m.CommercialAdsManager })));
const FeedbackInbox = lazy(() => import('@/components/admin/FeedbackInbox').then(m => ({ default: m.FeedbackInbox })));
const MerchantOutreachManager = lazy(() => import('@/components/admin/MerchantOutreachManager').then(m => ({ default: m.MerchantOutreachManager })));

type AdminSection = 'stats' | 'outreach' | 'ads' | 'neighborhoods' | 'subscriptions' | 'moderation' | 'users' | 'commercial' | 'feedback';

function AdminTabFallback({ ar }: { ar: boolean }) {
  return (
    <div className="flex min-h-48 items-center justify-center gap-3 rounded-2xl border bg-white text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" />
      {ar ? 'جارٍ تحميل القسم...' : 'Chargement de la section...'}
    </div>
  );
}

export function AdminDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const { language } = useLanguage();
  const ar = language === 'ar';
  const panelLanguage: 'ar' | 'fr' = ar ? 'ar' : 'fr';
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<AdminSection>('outreach');
  const [neighborhoods, setNeighborhoods] = useState<PendingNeighborhood[]>([]);

  const sections = [
    { value: 'outreach' as const, label: ar ? 'استقطاب المتاجر' : 'Prospection', icon: UserPlus },
    { value: 'stats' as const, label: ar ? 'نظرة عامة' : 'Vue d’ensemble', icon: LayoutDashboard },
    { value: 'moderation' as const, label: ar ? 'مراجعة المحتوى' : 'Modération', icon: ShieldCheck },
    { value: 'users' as const, label: ar ? 'المستخدمون' : 'Utilisateurs', icon: Users },
    { value: 'ads' as const, label: ar ? 'الإعلانات' : 'Publicités', icon: Megaphone },
    ...(commercialAdsEnabled ? [{ value: 'commercial' as const, label: ar ? 'الإعلانات الممولة' : 'Campagnes sponsorisées', icon: BarChart3 }] : []),
    { value: 'subscriptions' as const, label: ar ? 'الاشتراكات' : 'Abonnements', icon: CreditCard },
    { value: 'neighborhoods' as const, label: ar ? 'الأحياء' : 'Quartiers', icon: MapPin },
    { value: 'feedback' as const, label: ar ? 'رسائل وملاحظات' : 'Messages et retours', icon: MessageSquare },
  ];

  const activeSection = sections.find(section => section.value === activeTab) ?? sections[0];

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
    if (activeTab === 'neighborhoods' && (user?.profile?.role === 'admin' || user?.profile?.is_admin === true)) {
      void fetchNeighborhoods();
    }
  }, [user, activeTab]);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user || (user.profile?.role !== 'admin' && user.profile?.is_admin !== true)) return null;

  const renderNavigation = (compact = false) => (
    <nav aria-label={ar ? 'أقسام الإدارة' : 'Sections d’administration'} className={compact ? 'flex min-w-max gap-2' : 'space-y-1'}>
      {sections.map(section => {
        const Icon = section.icon;
        const selected = activeTab === section.value;
        return (
          <Button
            key={section.value}
            type="button"
            variant={selected ? 'secondary' : 'ghost'}
            size="sm"
            aria-current={selected ? 'page' : undefined}
            onClick={() => setActiveTab(section.value)}
            className={compact
              ? 'h-10 shrink-0 gap-2 rounded-xl px-3'
              : `h-11 w-full justify-start gap-3 rounded-xl px-3 text-start ${selected ? 'bg-orange-50 font-semibold text-orange-800 hover:bg-orange-50' : 'text-slate-600'}`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{section.label}</span>
          </Button>
        );
      })}
    </nav>
  );

  return (
    <>
      <SEO title="Admin Dashboard - Mobile Morocco" description="Panel d'administration Mobile Morocco" noindex />
      <div className="min-h-screen bg-slate-50 text-slate-900" dir={ar ? 'rtl' : 'ltr'}>
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur">
          <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-600 text-white shadow-sm">
                <Building2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight">Mobile Morocco</p>
                <p className="text-xs text-slate-500">{ar ? 'مركز إدارة المنصة' : 'Centre de gestion de la plateforme'}</p>
              </div>
            </div>
            <Link to="/" className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900">
              <ExternalLink className="h-4 w-4" />
              <span className="hidden sm:inline">{ar ? 'عرض الموقع' : 'Voir le site'}</span>
            </Link>
          </div>
        </header>

        <div className="mx-auto flex w-full max-w-[1600px] items-start gap-6 px-3 sm:px-6 lg:px-8">
          <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 overflow-y-auto py-7 lg:block">
            <div className="mb-5 px-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{ar ? 'مساحة العمل' : 'ESPACE DE TRAVAIL'}</p>
              <h1 className="mt-2 text-xl font-bold tracking-tight">{ar ? 'لوحة الإدارة' : 'Administration'}</h1>
              <p className="mt-1 text-xs leading-5 text-slate-500">{ar ? 'إدارة ومراقبة عمليات المنصة' : 'Pilotez les opérations de la plateforme'}</p>
            </div>
            {renderNavigation()}
            <div className="mt-8 rounded-2xl border border-orange-100 bg-orange-50/70 p-4">
              <p className="text-sm font-semibold text-orange-950">{ar ? 'Mobile Morocco' : 'Mobile Morocco'}</p>
              <p className="mt-1 text-xs leading-5 text-orange-900/70">{ar ? 'إدارة آمنة ومركزية للمتاجر والإعلانات والمستخدمين.' : 'Gestion centralisée des boutiques, annonces et utilisateurs.'}</p>
            </div>
          </aside>

          <main className="min-w-0 flex-1 py-5 sm:py-7 lg:py-8">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-orange-700">{ar ? 'مركز التحكم' : 'CENTRE DE CONTRÔLE'}</p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{activeSection.label}</h2>
                <p className="mt-1 text-sm text-slate-500">{ar ? 'تابع نشاط المنصة وأنجز مهام الإدارة من مكان واحد.' : 'Suivez l’activité et gérez la plateforme depuis un espace unique.'}</p>
              </div>
              <div className="hidden items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 sm:inline-flex">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {ar ? 'مساحة الإدارة' : 'Espace administrateur'}
              </div>
            </div>

            <div className="mb-5 overflow-x-auto pb-2 lg:hidden">
              {renderNavigation(true)}
            </div>

            <Tabs value={activeTab} onValueChange={value => setActiveTab(value as AdminSection)} className="min-w-0">
              <TabsContent value="stats" className="mt-0 focus-visible:outline-none">
                <Card className="overflow-hidden rounded-2xl border-slate-200 shadow-sm">
                  <CardHeader className="border-b border-slate-100 bg-white px-5 py-4 sm:px-6">
                    <CardTitle className="text-base">{ar ? 'مؤشرات المنصة' : 'Indicateurs de la plateforme'}</CardTitle>
                  </CardHeader>
                  <CardContent className="bg-slate-50/60 p-4 sm:p-6">
                    <Suspense fallback={<AdminTabFallback ar={ar} />}><RealTimeStats language={panelLanguage} /></Suspense>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="ads" className="mt-0 focus-visible:outline-none">
                <Card className="rounded-2xl border-slate-200 shadow-sm"><CardHeader><CardTitle>{ar ? 'إدارة الإعلانات' : 'Gestion des publicités'}</CardTitle></CardHeader><CardContent><Suspense fallback={<AdminTabFallback ar={ar} />}><AdList isRTL={ar} /></Suspense></CardContent></Card>
              </TabsContent>

              <TabsContent value="neighborhoods" className="mt-0 focus-visible:outline-none">
                <Card className="rounded-2xl border-slate-200 shadow-sm"><CardHeader><CardTitle>{ar ? 'إدارة الأحياء' : 'Gestion des quartiers'}</CardTitle></CardHeader><CardContent><Suspense fallback={<AdminTabFallback ar={ar} />}><NeighborhoodList neighborhoods={neighborhoods} onUpdate={fetchNeighborhoods} language={language} /></Suspense></CardContent></Card>
              </TabsContent>

              <TabsContent value="subscriptions" className="mt-0 focus-visible:outline-none">
                <Card className="rounded-2xl border-slate-200 shadow-sm"><CardHeader><CardTitle>{ar ? 'إدارة الاشتراكات' : 'Gestion des abonnements'}</CardTitle></CardHeader><CardContent><Suspense fallback={<AdminTabFallback ar={ar} />}><SubscriptionList language={panelLanguage} /></Suspense></CardContent></Card>
              </TabsContent>

              <TabsContent value="moderation" className="mt-0 focus-visible:outline-none">
                <Suspense fallback={<AdminTabFallback ar={ar} />}><AdminModerationQueue language={panelLanguage} /></Suspense>
              </TabsContent>

              <TabsContent value="users" className="mt-0 focus-visible:outline-none">
                <Suspense fallback={<AdminTabFallback ar={ar} />}><AdminUsersManagement language={panelLanguage} /></Suspense>
              </TabsContent>

              <TabsContent value="outreach" className="mt-0 focus-visible:outline-none">
                <Card className="rounded-2xl border-slate-200 shadow-sm"><CardContent className="pt-6"><Suspense fallback={<AdminTabFallback ar={ar} />}><MerchantOutreachManager language={panelLanguage} /></Suspense></CardContent></Card>
              </TabsContent>

              <TabsContent value="feedback" className="mt-0 focus-visible:outline-none">
                <Card className="rounded-2xl border-slate-200 shadow-sm"><CardHeader><CardTitle>{ar ? 'ملاحظات ومشاكل المستخدمين' : 'Retours et problèmes utilisateurs'}</CardTitle></CardHeader><CardContent><Suspense fallback={<AdminTabFallback ar={ar} />}><FeedbackInbox /></Suspense></CardContent></Card>
              </TabsContent>

              {commercialAdsEnabled && <TabsContent value="commercial" className="mt-0 focus-visible:outline-none"><Suspense fallback={<AdminTabFallback ar={ar} />}><CommercialAdsManager language={panelLanguage} /></Suspense></TabsContent>}
            </Tabs>
          </main>
        </div>
      </div>
    </>
  );
}
