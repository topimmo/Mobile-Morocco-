import { useEffect, useState } from 'react';
import { Check, Crown, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';

type PlanId = 'free' | 'starter' | 'pro' | 'business';
type Plan = { id: PlanId; name: string; price: number; features: string[] };

interface SubscriptionWidgetProps { language: 'ar' | 'fr' }

export function SubscriptionWidget({ language }: SubscriptionWidgetProps) {
  const { user } = useAuth();
  const ar = language === 'ar';
  const accountType = user?.profile?.user_type || '';
  const eligible = ['seller', 'repair_shop', 'technician'].includes(accountType);
  const db = supabase as any;
  const [catalog, setCatalog] = useState<Plan[]>([]);
  const [currentPlan, setCurrentPlan] = useState<PlanId>('free');
  const [requestStatus, setRequestStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(false);
  const [submitting, setSubmitting] = useState<PlanId | null>(null);

  useEffect(() => {
    let alive = true;
    async function load() {
      if (!user?.id) { setLoading(false); return; }
      setLoading(true);
      const now = new Date().toISOString();
      const [plansResult, subscriptionResult, requestResult] = await Promise.all([
        db.from('subscription_plans')
          .select('id,name_ar,name_fr,monthly_price_mad,features_ar,features_fr')
          .eq('is_active', true).order('sort_order', { ascending: true }),
        db.from('subscriptions')
          .select('plan_id,status,end_date')
          .eq('user_id', user.id).eq('status', 'active')
          .or(`end_date.is.null,end_date.gt.${now}`)
          .order('start_date', { ascending: false }).limit(1).maybeSingle(),
        db.from('subscription_requests')
          .select('status,plan_id').eq('user_id', user.id)
          .eq('status', 'pending').limit(1).maybeSingle(),
      ]);
      if (!alive) return;
      if (plansResult.error) {
        console.error('Subscription plan catalogue could not be loaded:', plansResult.error);
        setCatalogError(true);
        setCatalog([]);
      } else {
        setCatalog((plansResult.data || []).map((row: any) => ({
          id: row.id as PlanId,
          name: ar ? row.name_ar : row.name_fr,
          price: Number(row.monthly_price_mad),
          features: (ar ? row.features_ar : row.features_fr) || [],
        })));
      }
      const activePlan = subscriptionResult.data?.plan_id;
      const legacyPlan = user.profile?.subscription_type;
      const validLegacyPlan = typeof legacyPlan === 'string' && ['free','starter','pro','business'].includes(legacyPlan);
      setCurrentPlan((activePlan || (validLegacyPlan ? legacyPlan : 'free')) as PlanId);
      if (requestResult.data?.status) setRequestStatus(requestResult.data.status);
      setLoading(false);
    }
    void load();
    return () => { alive = false; };
  }, [user?.id, user?.profile?.subscription_type, ar]);

  const requestUpgrade = async (planId: PlanId) => {
    if (!user?.id || !eligible || planId === 'free') return;
    setSubmitting(planId);
    const { error } = await db.from('subscription_requests').insert({
      user_id: user.id, plan_id: planId, user_type: accountType, status: 'pending',
    });
    setSubmitting(null);
    if (error) {
      const message = error.code === '23505'
        ? (ar ? 'لديك طلب اشتراك قيد المراجعة بالفعل.' : 'Vous avez déjà une demande en attente.')
        : (ar ? 'تعذر إرسال الطلب. حاول لاحقاً.' : 'Impossible d’envoyer la demande. Réessayez plus tard.');
      toast({ title: ar ? 'تعذر إتمام الطلب' : 'Demande non envoyée', description: message, variant: 'destructive' });
      return;
    }
    setRequestStatus('pending');
    toast({
      title: ar ? 'تم إرسال الطلب' : 'Demande envoyée',
      description: ar ? 'سيتم تفعيل المزايا بعد موافقة الإدارة والتحقق من الدفع.' : 'Les avantages seront activés après validation administrative et vérification du paiement.',
    });
  };

  const currentPlanName = catalog.find(plan => plan.id === currentPlan)?.name || currentPlan;

  return (
    <section className="glass-card rounded-xl p-5 sm:p-6 space-y-5">
      <div className={`flex items-center gap-2 ${ar ? 'flex-row-reverse text-right' : ''}`}>
        <Crown className="h-5 w-5 text-accent" />
        <div className="flex-1">
          <h2 className={`font-semibold text-lg ${ar ? 'font-tajawal' : ''}`}>{ar ? 'اشتراك نشاطك التجاري' : 'Abonnement professionnel'}</h2>
          <p className="text-sm text-muted-foreground">{ar ? 'مزايا وحدود كل باقة كما هي مسجلة في النظام.' : 'Avantages et limites réels de chaque formule.'}</p>
        </div>
      </div>

      <div className="rounded-lg border border-white/10 p-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs text-muted-foreground">{ar ? 'الخطة الحالية' : 'Formule actuelle'}</p>
          <p className="font-semibold">{currentPlanName}</p>
        </div>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <span className="text-xs rounded-full bg-white/10 px-3 py-1">{ar ? 'حالة الحساب' : 'Compte'}</span>}
      </div>

      {catalogError && <p className="text-sm text-destructive">{ar ? 'تعذر تحميل الباقات من قاعدة البيانات. لم نعرض أسعاراً أو مزايا غير مؤكدة.' : 'Impossible de charger les formules depuis la base. Aucun tarif ni avantage non vérifié ne sera affiché.'}</p>}

      {eligible ? (
        <>
          {requestStatus === 'pending' && <p className={`text-sm rounded-lg bg-amber-500/10 border border-amber-500/20 p-3 ${ar ? 'font-tajawal text-right' : ''}`}>{ar ? 'لديك طلب ترقية قيد المراجعة. لن يتم تفعيل أي خطة مدفوعة قبل موافقة الإدارة وتأكيد الدفع.' : 'Une demande est en cours. Aucun forfait payant ne sera activé avant validation administrative et confirmation du paiement.'}</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {catalog.map(plan => {
              const isCurrent = plan.id === currentPlan;
              return (
                <article key={plan.id} className={`rounded-xl border p-4 flex flex-col gap-3 ${plan.id === 'pro' ? 'border-primary/60 bg-primary/5' : 'border-white/10'}`}>
                  <div>
                    <h3 className="font-semibold">{plan.name}</h3>
                    <p className="mt-1 text-2xl font-bold tabular-nums">{plan.price} <span className="text-xs font-normal text-muted-foreground">DH / {ar ? 'شهر' : 'mois'}</span></p>
                  </div>
                  <ul className="space-y-2 text-sm flex-1">
                    {plan.features.map(feature => <li key={feature} className="flex items-start gap-2"><Check className="h-4 w-4 text-primary shrink-0 mt-0.5" /><span>{feature}</span></li>)}
                  </ul>
                  {plan.id === 'free' || isCurrent ? (
                    <Button variant="outline" disabled className="w-full">{isCurrent ? (ar ? 'خطتك الحالية' : 'Formule actuelle') : (ar ? 'الخطة الأساسية' : 'Formule de base')}</Button>
                  ) : (
                    <Button className="w-full" disabled={!!requestStatus || !!submitting || loading} onClick={() => void requestUpgrade(plan.id)}>
                      {submitting === plan.id ? <Loader2 className="h-4 w-4 animate-spin" /> : (ar ? 'طلب الترقية' : 'Demander la mise à niveau')}
                    </Button>
                  )}
                </article>
              );
            })}
          </div>
          <p className={`text-xs text-muted-foreground ${ar ? 'font-tajawal text-right' : ''}`}>{ar ? 'الاشتراك شهري ويُفعّل بعد مراجعة الإدارة والتحقق اليدوي من الدفع. لا يتم الخصم تلقائياً.' : 'Abonnement mensuel activé après examen administratif et vérification manuelle du paiement. Aucun prélèvement automatique.'}</p>
        </>
      ) : (
        <p className={`text-sm text-muted-foreground ${ar ? 'font-tajawal text-right' : ''}`}>{ar ? 'الاشتراكات المهنية متاحة للبائعين ومحلات الإصلاح والتقنيين. حساب الزائر مجاني، ويستعمل المعلن نظام الحملات الإعلانية المنفصل.' : 'Les abonnements professionnels sont réservés aux vendeurs, ateliers et techniciens. Les visiteurs restent gratuits; les annonceurs utilisent les campagnes publicitaires.'}</p>
      )}
    </section>
  );
}
