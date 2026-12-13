import { useEffect, useState } from 'react';
import { Check, Crown, Loader2, UploadCloud, FileText, Copy } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/use-toast';

type PlanId = 'free' | 'starter' | 'pro' | 'business';
type Plan = { id: PlanId; name: string; price: number; features: string[] };
type RequestInfo = { id: string; status: string; plan_id: string; payment_reference: string | null; payment_proof_path: string | null };

interface SubscriptionWidgetProps { language: 'ar' | 'fr' }

const workflowText: Record<string, [string, string]> = {
  pending: ['طلبك وصل إلى الإدارة وهو في انتظار المراجعة الأولية.', 'Votre demande attend la première validation.'],
  awaiting_payment: ['تم قبول طلبك مبدئياً. أكمل الأداء وأرسل إثبات التحويل أدناه. لن تُفعّل الباقة قبل الموافقة النهائية.', 'Votre demande est acceptée. Effectuez le paiement et envoyez la preuve ci-dessous. Le forfait ne sera activé qu’après validation finale.'],
  payment_submitted: ['توصلنا بإثبات الأداء. طلبك الآن في انتظار التحقق والموافقة النهائية من الإدارة.', 'Votre preuve a été reçue. La demande attend la vérification et l’approbation finale.'],
  approved: ['تمت الموافقة النهائية وتفعيل اشتراكك.', 'Votre abonnement a été approuvé et activé.'],
  rejected: ['تم رفض الطلب أو إثبات الأداء. يرجى مراجعة ملاحظة الإدارة أو التواصل معها.', 'La demande ou la preuve a été refusée. Consultez la note de l’administration ou contactez-la.'],
  cancelled: ['تم إلغاء الطلب.', 'La demande a été annulée.'],
};

export function SubscriptionWidget({ language }: SubscriptionWidgetProps) {
  const { user } = useAuth();
  const ar = language === 'ar';
  const accountType = user?.profile?.user_type || '';
  const eligible = ['seller', 'repair_shop', 'technician'].includes(accountType);
  const db = supabase as any;
  const [catalog, setCatalog] = useState<Plan[]>([]);
  const [currentPlan, setCurrentPlan] = useState<PlanId>('free');
  const [request, setRequest] = useState<RequestInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(false);
  const [submitting, setSubmitting] = useState<PlanId | null>(null);
  const [paymentReference, setPaymentReference] = useState('');
  const [proof, setProof] = useState<File | null>(null);
  const [sendingProof, setSendingProof] = useState(false);

  const load = async () => {
    if (!user?.id) { setLoading(false); return; }
    setLoading(true);
    const now = new Date().toISOString();
    const [plansResult, subscriptionResult, requestResult] = await Promise.all([
      db.from('subscription_plans').select('id,name_ar,name_fr,monthly_price_mad,features_ar,features_fr').eq('is_active', true).order('sort_order', { ascending: true }),
      db.from('subscriptions').select('plan_id,status,end_date').eq('user_id', user.id).eq('status', 'active').or(`end_date.is.null,end_date.gt.${now}`).order('start_date', { ascending: false }).limit(1).maybeSingle(),
      db.from('subscription_requests').select('id,status,plan_id,payment_reference,payment_proof_path').eq('user_id', user.id).in('status', ['pending','awaiting_payment','payment_submitted']).order('requested_at', { ascending: false }).limit(1).maybeSingle(),
    ]);
    if (plansResult.error) {
      console.error('Subscription catalogue load failed:', plansResult.error);
      setCatalogError(true); setCatalog([]);
    } else {
      setCatalog((plansResult.data || []).map((row: any) => ({
        id: row.id as PlanId, name: ar ? row.name_ar : row.name_fr,
        price: Number(row.monthly_price_mad), features: (ar ? row.features_ar : row.features_fr) || [],
      })));
    }
    if (subscriptionResult.error) console.error('Active subscription could not be verified:', subscriptionResult.error);
    const activePlan = subscriptionResult.data?.plan_id;
    setCurrentPlan((activePlan && ['free','starter','pro','business'].includes(activePlan) ? activePlan : 'free') as PlanId);
    setRequest(requestResult.data || null);
    setLoading(false);
  };

  useEffect(() => { void load(); }, [user?.id, ar]);

  const requestUpgrade = async (planId: PlanId) => {
    if (!user?.id || !eligible || planId === 'free') return;
    setSubmitting(planId);
    const { error } = await db.from('subscription_requests').insert({
      user_id: user.id, plan_id: planId, user_type: accountType, status: 'pending',
    });
    setSubmitting(null);
    if (error) {
      const message = error.code === '23505'
        ? (ar ? 'لديك طلب اشتراك قيد المعالجة بالفعل.' : 'Vous avez déjà une demande en cours.')
        : (ar ? 'تعذر إرسال الطلب. حاول لاحقاً.' : 'Impossible d’envoyer la demande. Réessayez plus tard.');
      toast({ title: ar ? 'تعذر إتمام الطلب' : 'Demande non envoyée', description: message, variant: 'destructive' });
      return;
    }
    toast({ title: ar ? 'تم إرسال الطلب' : 'Demande envoyée' });
    await load();
  };

  const submitPaymentProof = async () => {
    if (!user?.id || !request || !proof) return;
    const extension = proof.name.split('.').pop()?.toLowerCase() || '';
    const allowed = ['jpg','jpeg','png','webp','pdf'];
    if (!allowed.includes(extension) || proof.size > 5 * 1024 * 1024) {
      toast({ title: ar ? 'ملف غير صالح' : 'Fichier invalide', description: ar ? 'استعمل صورة أو PDF بحجم أقصى 5 ميغابايت.' : 'Utilisez une image ou un PDF de 5 Mo maximum.', variant: 'destructive' });
      return;
    }
    setSendingProof(true);
    const path = `${user.id}/${request.id}/proof.${extension === 'jpeg' ? 'jpg' : extension}`;
    const { error: uploadError } = await supabase.storage.from('commercial-ad-payment-proofs').upload(path, proof, {
      contentType: proof.type, upsert: true,
    });
    if (uploadError) {
      setSendingProof(false);
      toast({ title: ar ? 'تعذر رفع إثبات الأداء' : 'Échec du téléversement', description: uploadError.message, variant: 'destructive' });
      return;
    }
    const { error } = await db.rpc('submit_subscription_payment', {
      p_request_id: request.id,
      p_payment_reference: paymentReference || null,
      p_payment_proof_path: path,
    });
    setSendingProof(false);
    if (error) {
      console.error('Subscription payment submission failed:', error);
      toast({ title: ar ? 'تعذر إرسال إثبات الأداء' : 'Impossible d’envoyer la preuve', description: error.message, variant: 'destructive' });
      return;
    }
    setProof(null); setPaymentReference('');
    toast({ title: ar ? 'تم إرسال إثبات الأداء بنجاح' : 'Preuve de paiement envoyée' });
    await load();
  };

  const currentPlanName = catalog.find(plan => plan.id === currentPlan)?.name || currentPlan;

  return (
    <section className="glass-card rounded-xl p-5 sm:p-6 space-y-5">
      <div className={`flex items-center gap-2 ${ar ? 'flex-row-reverse text-right' : ''}`}>
        <Crown className="h-5 w-5 text-accent" />
        <div className="flex-1">
          <h2 className={`font-semibold text-lg ${ar ? 'font-tajawal' : ''}`}>{ar ? 'اشتراك نشاطك التجاري' : 'Abonnement professionnel'}</h2>
          <p className="text-sm text-muted-foreground">{ar ? 'يتم تفعيل الاشتراك بعد قبول الطلب والتحقق من الأداء والموافقة النهائية.' : 'Activation après acceptation, paiement vérifié et approbation finale.'}</p>
        </div>
      </div>

      <div className="rounded-lg border border-white/10 p-4 flex flex-wrap items-center justify-between gap-2">
        <div><p className="text-xs text-muted-foreground">{ar ? 'الخطة الحالية' : 'Formule actuelle'}</p><p className="font-semibold">{currentPlanName}</p></div>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <span className="text-xs rounded-full bg-white/10 px-3 py-1">{ar ? 'حالة الحساب' : 'Compte'}</span>}
      </div>

      {catalogError && <p className="text-sm text-destructive">{ar ? 'تعذر تحميل الباقات من قاعدة البيانات.' : 'Impossible de charger les formules depuis la base.'}</p>}

      {eligible ? <>
        {request && <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-3">
          <div className="flex items-center gap-2"><BadgeStatus status={request.status} ar={ar} /><span className="font-semibold text-sm">{ar ? 'طلب الاشتراك الحالي' : 'Demande en cours'}</span></div>
          <p className={`text-sm ${ar ? 'text-right font-tajawal' : ''}`}>{workflowText[request.status]?.[ar ? 0 : 1] || request.status}</p>
          {request.status === 'awaiting_payment' && <div className="space-y-3">
            <PaymentAccountDetails ar={ar} />
            <p className="text-sm text-muted-foreground">{ar ? 'بعد الحصول على بيانات الأداء من الإدارة، أرسل إثبات التحويل هنا.' : 'Après avoir obtenu les coordonnées de paiement auprès de l’administration, envoyez votre justificatif ici.'}</p>
            <Input value={paymentReference} onChange={event => setPaymentReference(event.target.value)} placeholder={ar ? 'مرجع التحويل (اختياري)' : 'Référence du virement (facultatif)'} />
            <label className="flex flex-col gap-2 text-sm"><span>{ar ? 'وصل الأداء (صورة أو PDF، 5MB كحد أقصى)' : 'Justificatif (image ou PDF, 5 Mo max)'}</span><input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={event => setProof(event.target.files?.[0] || null)} /></label>
            {proof && <p className="text-xs text-muted-foreground flex items-center gap-2"><FileText className="h-4 w-4" />{proof.name}</p>}
            <Button onClick={() => void submitPaymentProof()} disabled={!proof || sendingProof} className="w-full">{sendingProof ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4 mr-2" />}{ar ? 'إرسال إثبات الأداء' : 'Envoyer le justificatif'}</Button>
          </div>}
        </div>}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {catalog.map(plan => {
            const isCurrent = plan.id === currentPlan;
            return <article key={plan.id} className={`rounded-xl border p-4 flex flex-col gap-3 ${plan.id === 'pro' ? 'border-primary/60 bg-primary/5' : 'border-white/10'}`}>
              <div><h3 className="font-semibold">{plan.name}</h3><p className="mt-1 text-2xl font-bold tabular-nums">{plan.price} <span className="text-xs font-normal text-muted-foreground">DH / {ar ? 'شهر' : 'mois'}</span></p></div>
              <ul className="space-y-2 text-sm flex-1">{plan.features.map(feature => <li key={feature} className="flex items-start gap-2"><Check className="h-4 w-4 text-primary shrink-0 mt-0.5" /><span>{feature}</span></li>)}</ul>
              {plan.id === 'free' || isCurrent ? <Button variant="outline" disabled className="w-full">{isCurrent ? (ar ? 'خطتك الحالية' : 'Formule actuelle') : (ar ? 'الخطة الأساسية' : 'Formule de base')}</Button>
              : <Button className="w-full" disabled={!!request || !!submitting || loading} onClick={() => void requestUpgrade(plan.id)}>{submitting === plan.id ? <Loader2 className="h-4 w-4 animate-spin" /> : (ar ? 'طلب الترقية' : 'Demander la mise à niveau')}</Button>}
            </article>;
          })}
        </div>
        <p className={`text-xs text-muted-foreground ${ar ? 'font-tajawal text-right' : ''}`}>{ar ? 'الأداء يدوي ولا يتم تفعيل الاشتراك إلا بعد التحقق النهائي من الإدارة.' : 'Paiement manuel. Le forfait ne sera activé qu’après vérification finale par l’administration.'}</p>
      </> : <p className={`text-sm text-muted-foreground ${ar ? 'font-tajawal text-right' : ''}`}>{ar ? 'الاشتراكات المهنية متاحة للبائعين ومحلات الإصلاح والتقنيين. حساب الزائر مجاني، ويستعمل المعلن نظام الحملات الإعلانية المنفصل.' : 'Les abonnements professionnels sont réservés aux vendeurs, ateliers et techniciens. Les visiteurs restent gratuits; les annonceurs utilisent les campagnes publicitaires.'}</p>}
    </section>
  );
}

function BadgeStatus({ status, ar }: { status: string; ar: boolean }) {
  const color = status === 'approved' ? 'bg-emerald-500/10 text-emerald-600' : status === 'rejected' ? 'bg-destructive/10 text-destructive' : 'bg-amber-500/10 text-amber-700';
  const label = workflowText[status]?.[ar ? 0 : 1] || status;
  return <span className={`rounded-full px-3 py-1 text-xs font-medium ${color}`}>{label}</span>;
}


const PAYMENT_ACCOUNT = [
  ['Titulaire', 'Mr BOUKHRAS MOHAMED'],
  ['RIB', '190 780 2111115088700008 83'],
  ['IBAN', 'MA6419078021111150887000083'],
  ['SWIFT', 'BCPOMAMC'],
  ['Banque', 'Banque Populaire – GOULMIMA'],
] as const;

function PaymentAccountDetails({ ar }: { ar: boolean }) {
  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: ar ? 'تم نسخ ' + label : label + ' copié' });
    } catch {
      toast({ title: ar ? 'تعذر النسخ تلقائياً' : 'Copie impossible', description: value });
    }
  };

  return (
    <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-3">
      <div>
        <h3 className="font-semibold">{ar ? 'بيانات الحساب البنكي للأداء' : 'Coordonnées bancaires pour le virement'}</h3>
        <p className="text-xs text-muted-foreground">{ar ? 'يرجى التأكد من البيانات قبل التحويل.' : 'Vérifiez les coordonnées avant d’effectuer le virement.'}</p>
      </div>
      <dl className="space-y-2">
        {PAYMENT_ACCOUNT.map(([label, value]) => (
          <div key={label} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-2 last:border-0 last:pb-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="flex items-center gap-2 text-sm font-medium text-right break-all">
              <span dir="ltr">{value}</span>
              <Button type="button" size="icon" variant="ghost" className="h-7 w-7 shrink-0" onClick={() => void copy(value, label)} aria-label={ar ? 'نسخ ' + label : 'Copier ' + label}>
                <Copy className="h-3.5 w-3.5" />
              </Button>
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">{ar ? 'لا ترسل أي مبلغ قبل الموافقة المبدئية. بعد التحويل، أرفق وصل الأداء هنا.' : 'N’effectuez le virement qu’après l’acceptation initiale. Joignez ensuite le justificatif ici.'}</p>
    </div>
  );
}
