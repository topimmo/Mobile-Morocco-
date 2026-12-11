import { useEffect, useMemo, useState } from 'react';
import { Check, Crown, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';

type PlanId = 'free' | 'starter' | 'pro' | 'business';
type Plan = {
  id: PlanId;
  name: string;
  price: number;
  features: string[];
};

const plans: Record<'ar' | 'fr', Plan[]> = {
  ar: [
    { id: 'free', name: 'مجاني', price: 0, features: ['صفحة نشاط أساسية', 'عدد محدود من المنتجات', 'استقبال رسائل الزبائن'] },
    { id: 'starter', name: 'البداية', price: 79, features: ['منتجات أكثر', 'إدارة المخزون الأساسية', 'إحصائيات الزيارات', 'صفحة متجر محسنة'] },
    { id: 'pro', name: 'الاحترافية', price: 149, features: ['إدارة متقدمة للمخزون والطلبات', 'إحصائيات التفاعل', 'أدوات قطع الغيار والتوافق', 'أدوات ترويج إضافية'] },
    { id: 'business', name: 'الأعمال', price: 299, features: ['عدة مستخدمين أو فروع', 'تقارير متقدمة', 'إدارة تجارية موسعة', 'أولوية دعم'] },
  ],
  fr: [
    { id: 'free', name: 'Gratuit', price: 0, features: ['Page professionnelle de base', 'Nombre limité de produits', 'Réception des messages'] },
    { id: 'starter', name: 'Starter', price: 79, features: ['Plus de produits', 'Gestion de stock de base', 'Statistiques de visites', 'Page boutique améliorée'] },
    { id: 'pro', name: 'Pro', price: 149, features: ['Gestion avancée du stock et des demandes', 'Statistiques d’engagement', 'Outils pièces et compatibilité', 'Outils promotionnels supplémentaires'] },
    { id: 'business', name: 'Business', price: 299, features: ['Plusieurs utilisateurs ou succursales', 'Rapports avancés', 'Gestion commerciale étendue', 'Assistance prioritaire'] },
  ],
};

interface SubscriptionWidgetProps { language: 'ar' | 'fr' }

export function SubscriptionWidget({ language }: SubscriptionWidgetProps) {
  const { user } = useAuth();
  const ar = language === 'ar';
  const accountType = user?.profile?.user_type || '';
  const eligible = ['seller', 'repair_shop', 'technician'].includes(accountType);
  const db = supabase as any;
  const [currentPlan, setCurrentPlan] = useState<string>('free');
  const [requestStatus, setRequestStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState<PlanId | null>(null);
  const catalog = useMemo(() => plans[language], [language]);

  useEffect(() => {
    let alive = true;
    async function load() {
      if (!user?.id) { setLoading(false); return; }
      setLoading(true);
      const [subscriptionResult, requestResult] = await Promise.all([
        db.from('subscriptions').select('plan_id,status').eq('user_id', user.id).eq('status', 'active').order('start_date', { ascending: false }).limit(1).maybeSingle(),
        db.from('subscription_requests').select('status,plan_id').eq('user_id', user.id).eq('status', 'pending').limit(1).maybeSingle(),
      ]);
      if (!alive) return;
      if (subscriptionResult.data?.plan_id) setCurrentPlan(subscriptionResult.data.plan_id);
      else if (user.profile?.subscription_type) setCurrentPlan(user.profile.subscription_type);
      if (requestResult.data?.status) setRequestStatus(requestResult.data.status);
      setLoading(false);
    }
    void load();
    return () => { alive = false; };
  }, [user?.id]);

  const requestUpgrade = async (planId: PlanId) => {
    if (!user?.id || !eligible || planId === 'free') return;
    setSubmitting(planId);
    const { error } = await db.from('subscription_requests').insert({
      user_id: user.id,
      plan_id: planId,
      user_type: accountType,
      status: 'pending',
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
    toast({ title: ar ? 'تم إرسال الطلب' : 'Demande envoyée', description: ar ? 'سيقوم فريق Mobile Morocco بمراجعته. لا يتم خصم أي مبلغ الآن.' : 'L’équipe Mobile Morocco l’examinera. Aucun paiement n’est prélevé maintenant.' });
  };

  return (
    <section className="glass-card rounded-xl p-5 sm:p-6 space-y-5">
      <div className={`flex items-center gap-2 ${ar ? 'flex-row-reverse text-right' : ''}`}>
        <Crown className="h-5 w-5 text-accent" />
        <div className="flex-1">
          <h2 className={`font-semibold text-lg ${ar ? 'font-tajawal' : ''}`}>{ar ? 'اشتراك نشاطك التجاري' : 'Abonnement professionnel'}</h2>
          <p className="text-sm text-muted-foreground">{ar ? 'اختر الخطة المناسبة لنشاطك. الأسعار شهرية بالدرهم المغربي.' : 'Choisissez la formule adaptée. Prix mensuels en dirhams marocains.'}</p>
        </div>
      </div>

      <div className="rounded-lg border border-white/10 p-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs text-muted-foreground">{ar ? 'الخطة الحالية' : 'Formule actuelle'}</p>
          <p className="font-semibold">{catalog.find(p => p.id === currentPlan)?.name || currentPlan}</p>
        </div>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <span className="text-xs rounded-full bg-white/10 px-3 py-1">{ar ? 'حالة الحساب' : 'Compte'}</span>}
      </div>

      {eligible ? (
        <>
          {requestStatus === 'pending' && <p className={`text-sm rounded-lg bg-amber-500/10 border border-amber-500/20 p-3 ${ar ? 'font-tajawal text-right' : ''}`}>{ar ? 'لديك طلب ترقية قيد المراجعة. لن يتم تفعيل أي خطة مدفوعة قبل موافقة الإدارة وتأكيد الدفع.' : 'Une demande de mise à niveau est en cours. Aucun forfait payant ne sera activé avant validation administrative et confirmation du paiement.'}</p>}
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
          <p className={`text-xs text-muted-foreground ${ar ? 'font-tajawal text-right' : ''}`}>{ar ? 'الأسعار المقترحة تجريبية وقابلة للتعديل. طلب الترقية لا يعني الاشتراك أو الدفع؛ تتم مراجعة الطلب يدوياً قبل أي تفعيل.' : 'Tarifs pilotes modifiables. Une demande ne constitue ni un abonnement ni un paiement; elle est vérifiée manuellement avant toute activation.'}</p>
        </>
      ) : (
        <p className={`text-sm text-muted-foreground ${ar ? 'font-tajawal text-right' : ''}`}>{ar ? 'الاشتراكات المهنية متاحة حالياً للبائعين ومحلات الإصلاح والتقنيين. حساب الزائر مجاني، ويستعمل المعلن نظام الحملات الإعلانية المنفصل.' : 'Les abonnements professionnels sont réservés aux vendeurs, ateliers et techniciens. Les visiteurs restent gratuits; les annonceurs utilisent le système de campagnes publicitaires séparé.'}</p>
      )}
    </section>
  );
}
