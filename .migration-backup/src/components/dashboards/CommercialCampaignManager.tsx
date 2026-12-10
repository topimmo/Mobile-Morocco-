import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, FileCheck2, Megaphone, Plus, RefreshCw, UploadCloud } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/use-toast';

type Props = { language: 'ar' | 'fr' };
type Slot = 'top' | 'bottom';
type Inventory = { page: string; slot: Slot; desktop_sizes: string[]; mobile_sizes: string[] };
type PricingPackage = { id: string; code: string; name_ar: string; name_fr: string; slot: Slot; duration_days: number; price_mad: number };
type Campaign = {
  id: string; title: string; slot: Slot; start_date: string; end_date: string;
  status: string | null; payment_status: string | null;
  price_amount_mad: number | null; price_currency: string | null;
};
type PaymentInstructions = {
  bank_name: string; beneficiary_name: string; rib: string; iban: string | null;
  instructions_ar: string | null; instructions_fr: string | null; is_enabled: boolean;
};
const proofBucket = 'commercial-ad-payment-proofs';
const MAX_PROOF_BYTES = 5 * 1024 * 1024;
const allowedProofTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

function localDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
function addDays(value: string, days: number) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + days);
  return localDate(date);
}
function isHttps(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch { return false; }
}

export function CommercialCampaignManager({ language }: Props) {
  const ar = language === 'ar';
  const { user } = useAuth();
  const today = localDate();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [inventory, setInventory] = useState<Inventory[]>([]);
  const [packages, setPackages] = useState<PricingPackage[]>([]);
  const [paymentInstructions, setPaymentInstructions] = useState<PaymentInstructions | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [schemaReady, setSchemaReady] = useState(false);
  const [schemaUnavailable, setSchemaUnavailable] = useState(false);
  const [proofFiles, setProofFiles] = useState<Record<string, File | null>>({});
  const [paymentReferences, setPaymentReferences] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    title: '', description: '', slot: 'top' as Slot, packageId: '',
    targetUrl: '', desktopUrl: '', mobileUrl: '', startDate: today,
  });

  const load = useCallback(async () => {
    if (!user?.id) { setLoading(false); return; }
    setLoading(true);
    const db = supabase as any;
    const [campaignResult, inventoryResult, packageResult, instructionsResult] = await Promise.all([
      db.from('ad_campaigns')
        .select('id,title,slot,start_date,end_date,status,payment_status,price_amount_mad,price_currency')
        .eq('advertiser_id', user.id).order('created_at', { ascending: false }).limit(50),
      db.from('banner_slots')
        .select('page,slot,desktop_sizes,mobile_sizes')
        .eq('page', 'home').eq('is_active', true).eq('sales_enabled', true)
        .not('verified_at', 'is', null),
      db.from('ad_pricing_packages')
        .select('id,code,name_ar,name_fr,slot,duration_days,price_mad')
        .eq('is_active', true).like('code', 'company_banner_%')
        .order('duration_days', { ascending: true }),
      db.from('commercial_ad_payment_instructions')
        .select('bank_name,beneficiary_name,rib,iban,instructions_ar,instructions_fr,is_enabled')
        .eq('id', true).maybeSingle(),
    ]);

    const failed = campaignResult.error || inventoryResult.error || packageResult.error || instructionsResult.error;
    if (failed) {
      console.error('Commercial ads schema/read failed:', failed);
      setCampaigns([]); setInventory([]); setPackages([]); setPaymentInstructions(null);
      setSchemaReady(false); setSchemaUnavailable(true);
    } else {
      setCampaigns((campaignResult.data || []) as Campaign[]);
      setInventory((inventoryResult.data || []) as Inventory[]);
      setPackages((packageResult.data || []) as PricingPackage[]);
      setPaymentInstructions(instructionsResult.data as PaymentInstructions | null);
      setSchemaReady(true); setSchemaUnavailable(false);
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => { void load(); }, [load]);

  const availableSlots = useMemo(() => new Set(inventory.map(item => item.slot)), [inventory]);
  const selectedInventory = inventory.find(item => item.slot === form.slot);
  const slotPackages = useMemo(() => packages.filter(item => item.slot === form.slot), [packages, form.slot]);
  const selectedPackage = useMemo(
    () => slotPackages.find(item => item.id === form.packageId) || slotPackages[0],
    [slotPackages, form.packageId],
  );
  const endDate = selectedPackage ? addDays(form.startDate, selectedPackage.duration_days - 1) : '';

  useEffect(() => {
    if (!availableSlots.has(form.slot)) {
      const nextSlot = (['top', 'bottom'] as Slot[]).find(slot => availableSlots.has(slot));
      if (nextSlot) setForm(current => ({ ...current, slot: nextSlot, packageId: '' }));
    }
  }, [availableSlots, form.slot]);

  useEffect(() => {
    if (slotPackages.length && !slotPackages.some(item => item.id === form.packageId)) {
      setForm(current => ({ ...current, packageId: slotPackages[0].id }));
    }
  }, [slotPackages, form.packageId]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    const userId = authData.user?.id;
    if (authError || !userId) {
      toast({ title: ar ? 'يرجى تسجيل الدخول مجدداً' : 'Veuillez vous reconnecter', variant: 'destructive' });
      return;
    }
    if (!schemaReady || !selectedPackage || !availableSlots.has(form.slot) ||
      !form.title.trim() || !isHttps(form.targetUrl) || !isHttps(form.desktopUrl) ||
      !isHttps(form.mobileUrl) || form.startDate < today || !endDate) {
      toast({ title: ar ? 'أكمل البيانات وتأكد من الروابط والموضع والمدة.' : 'Vérifiez les champs, les liens HTTPS, l’emplacement et la durée.', variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      const { error } = await (supabase as any).rpc('submit_commercial_ad_booking', {
        p_campaign_id: crypto.randomUUID(),
        p_booking_id: crypto.randomUUID(),
        p_title: form.title.trim(),
        p_description: form.description.trim(),
        p_page: 'home',
        p_slot: form.slot,
        p_target_url: form.targetUrl.trim(),
        p_banner_desktop_url: form.desktopUrl.trim(),
        p_banner_mobile_url: form.mobileUrl.trim(),
        p_start_date: form.startDate,
        p_end_date: endDate,
        p_fixed_total: Number(selectedPackage.price_mad),
        p_payment_proof_path: null,
      });
      if (error) throw error;

      toast({ title: ar ? 'تم إرسال طلب الحملة للقبول الأولي. لا يلزم الدفع الآن.' : 'Demande envoyée pour prévalidation. Aucun paiement n’est demandé pour le moment.' });
      setShowForm(false);
      setForm({ title: '', description: '', slot: 'top', packageId: '', targetUrl: '', desktopUrl: '', mobileUrl: '', startDate: today });
      await load();
    } catch (error) {
      console.error('Commercial campaign submission failed:', error);
      toast({
        title: ar ? 'تعذر إرسال طلب الحملة' : 'Envoi de la demande impossible',
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      });
    } finally { setSaving(false); }
  };

  const submitPaymentProof = async (campaign: Campaign) => {
    const proof = proofFiles[campaign.id];
    if (!proof || !paymentInstructions?.is_enabled) return;
    if (!allowedProofTypes.includes(proof.type) || proof.size > MAX_PROOF_BYTES) {
      toast({ title: ar ? 'الإثبات يجب أن يكون JPG أو PNG أو WebP أو PDF، بحجم لا يتجاوز 5MB.' : 'La preuve doit être JPG, PNG, WebP ou PDF, avec une taille maximale de 5 Mo.', variant: 'destructive' });
      return;
    }
    const { data: authData, error: authError } = await supabase.auth.getUser();
    const userId = authData.user?.id;
    if (authError || !userId || userId !== user?.id) {
      toast({ title: ar ? 'انتهت الجلسة. أعد تسجيل الدخول.' : 'Session expirée. Reconnectez-vous.', variant: 'destructive' });
      return;
    }

    setUploadingId(campaign.id);
    const extension = proof.type === 'application/pdf' ? 'pdf'
      : proof.type === 'image/png' ? 'png'
      : proof.type === 'image/webp' ? 'webp' : 'jpg';
    const proofPath = `${userId}/${campaign.id}/proof.${extension}`;
    let uploaded = false;
    try {
      const { error: uploadError } = await supabase.storage.from(proofBucket)
        .upload(proofPath, proof, { contentType: proof.type, cacheControl: '3600', upsert: false });
      if (uploadError) throw uploadError;
      uploaded = true;

      const { error } = await (supabase as any).rpc('submit_commercial_ad_payment_proof', {
        p_campaign_id: campaign.id,
        p_payment_method: 'bank_transfer',
        p_payment_reference: (paymentReferences[campaign.id] || '').trim() || null,
        p_payment_proof_path: proofPath,
      });
      if (error) throw error;

      toast({ title: ar ? 'تم استلام إثبات الأداء. ينتظر التحقق من الإدارة.' : 'Preuve reçue. En attente de vérification par l’administration.' });
      setProofFiles(current => ({ ...current, [campaign.id]: null }));
      setPaymentReferences(current => ({ ...current, [campaign.id]: '' }));
      await load();
    } catch (error) {
      if (uploaded) await supabase.storage.from(proofBucket).remove([proofPath]);
      console.error('Commercial payment proof submission failed:', error);
      toast({ title: ar ? 'تعذر إرسال إثبات الأداء' : 'Envoi de la preuve impossible', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    } finally { setUploadingId(null); }
  };

  const label = (value: string | null) => {
    const labels: Record<string, { ar: string; fr: string }> = {
      draft: { ar: 'مسودة', fr: 'Brouillon' },
      pending_review: { ar: 'بانتظار القبول الأولي', fr: 'En attente de prévalidation' },
      preapproved: { ar: 'مقبولة مبدئياً — الأداء مطلوب', fr: 'Prévalidée — paiement requis' },
      active: { ar: 'منشورة ونشطة', fr: 'Publiée et active' },
      rejected: { ar: 'مرفوضة', fr: 'Refusée' },
      paused: { ar: 'متوقفة', fr: 'En pause' },
      uploaded: { ar: 'تم رفع الإثبات', fr: 'Preuve reçue' },
      verified: { ar: 'تم التحقق من الأداء', fr: 'Paiement vérifié' },
      pending: { ar: 'بانتظار الأداء', fr: 'Paiement en attente' },
    };
    return labels[value || '']?.[ar ? 'ar' : 'fr'] || value || '—';
  };

  return (
    <section className="space-y-5" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{ar ? 'حملاتي الإعلانية التجارية' : 'Mes campagnes commerciales'}</h2>
          <p className="text-sm text-muted-foreground">{ar ? 'طلب أولي، قبول الإدارة، ثم الأداء والتحقق والنشر.' : 'Demande, prévalidation, paiement, vérification puis publication.'}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={() => void load()} disabled={loading} aria-label={ar ? 'تحديث' : 'Actualiser'}><RefreshCw className="h-4 w-4" /></Button>
          <Button onClick={() => setShowForm(value => !value)} disabled={!schemaReady || inventory.length === 0 || packages.length === 0}><Plus className="h-4 w-4 me-2" />{ar ? 'طلب حملة' : 'Nouvelle campagne'}</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
        {[
          ar ? '1. اختيار الموضع وإرسال الطلب' : '1. Choix et demande',
          ar ? '2. القبول الأولي' : '2. Prévalidation',
          ar ? '3. الأداء وإثباته' : '3. Paiement et preuve',
          ar ? '4. التحقق والنشر' : '4. Vérification et publication',
        ].map((step, index) => <div key={step} className="rounded-lg border bg-card px-3 py-3 flex items-center gap-2"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">{index + 1}</span><span>{step}</span></div>)}
      </div>

      {schemaUnavailable && <div role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm">
        {ar ? 'تعذر تحميل إعدادات الإعلانات التجارية. لم يتم استخدام نظام الإعلانات العادية بديلاً.' : 'Impossible de charger les paramètres publicitaires commerciaux. Les annonces classiques ne sont pas utilisées comme solution de remplacement.'}
      </div>}

      {schemaReady && inventory.length === 0 && <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        {ar ? 'لا توجد حالياً مساحات شركات مفعلة للبيع.' : 'Aucun emplacement commercial n’est actuellement ouvert à la réservation.'}
      </p>}

      {showForm && schemaReady && inventory.length > 0 && packages.length > 0 && (
        <form onSubmit={submit} className="rounded-xl border bg-card p-4 sm:p-6 space-y-4">
          <div className="space-y-2">
            <h3 className="font-semibold">{ar ? 'اختر مكان ظهور الإعلان' : 'Choisissez où votre publicité apparaîtra'}</h3>
            <p className="text-sm text-muted-foreground">{ar ? 'المواضع المتاحة حالياً على الصفحة الرئيسية فقط. لن نعرض موضعاً غير مربوط فعلياً بالموقع.' : 'Les emplacements actuellement disponibles sont sur la page d’accueil. Aucun emplacement non intégré n’est proposé.'}</p>
            <div className="grid sm:grid-cols-2 gap-3">
              {inventory.map(item => (
                <button key={item.slot} type="button" onClick={() => setForm(v => ({ ...v, slot: item.slot, packageId: '' }))}
                  aria-pressed={form.slot === item.slot}
                  className={`rounded-xl border p-4 text-start transition-colors ${form.slot === item.slot ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:border-primary/50'}`}>
                  <div className="flex items-center justify-between gap-2"><strong>{item.slot === 'top' ? (ar ? 'أعلى الصفحة الرئيسية' : 'Haut de la page d’accueil') : (ar ? 'أسفل الصفحة الرئيسية' : 'Bas de la page d’accueil')} </strong><span className="text-xs text-primary">{form.slot === item.slot ? (ar ? 'محدد' : 'Sélectionné') : ''}</span></div>
                  <div className="mt-3 rounded-lg bg-muted/70 p-3 space-y-2">
                    <div className="h-2 rounded bg-muted-foreground/20" />
                    {item.slot === 'top' && <div className="rounded border border-primary bg-primary/15 py-2 text-center text-xs font-semibold">{ar ? 'موضع البانر الإعلاني' : 'Emplacement bannière'}</div>}
                    <div className="h-12 rounded bg-muted-foreground/10" />
                    {item.slot === 'bottom' && <div className="rounded border border-primary bg-primary/15 py-2 text-center text-xs font-semibold">{ar ? 'موضع البانر الإعلاني' : 'Emplacement bannière'}</div>}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{ar ? 'الحاسوب:' : 'Ordinateur :'} {item.desktop_sizes.join(' / ')} · {ar ? 'الهاتف:' : 'Mobile :'} {item.mobile_sizes.join(' / ')}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2 sm:col-span-2">
              <Label>{ar ? 'اسم الحملة *' : 'Nom de la campagne *'}</Label>
              <Input required maxLength={120} value={form.title} onChange={e => setForm(v => ({ ...v, title: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>{ar ? 'مدة الحملة' : 'Durée'}</Label>
              <select className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm" value={selectedPackage?.id || ''} onChange={e => setForm(v => ({ ...v, packageId: e.target.value }))}>
                {slotPackages.map(item => <option key={item.id} value={item.id}>{item.duration_days} {ar ? 'يوماً' : 'jours'} — {Number(item.price_mad).toLocaleString(ar ? 'ar-MA' : 'fr-MA')} MAD</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label>{ar ? 'تاريخ البداية' : 'Date de début'}</Label>
              <Input required type="date" min={today} value={form.startDate} onChange={e => setForm(v => ({ ...v, startDate: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>{ar ? 'تاريخ النهاية المحسوب' : 'Date de fin calculée'}</Label>
              <Input readOnly value={endDate} aria-readonly="true" />
            </div>
            <div className="sm:col-span-2 rounded-lg border bg-muted/30 p-4 flex items-center justify-between gap-3">
              <span className="text-sm text-muted-foreground">{ar ? 'السعر الثابت المعتمد' : 'Tarif fixe validé'}</span>
              <strong className="text-xl text-primary tabular-nums">{selectedPackage ? Number(selectedPackage.price_mad).toLocaleString(ar ? 'ar-MA' : 'fr-MA') : '—'} MAD</strong>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>{ar ? 'وصف مختصر' : 'Description'}</Label>
              <Input maxLength={500} value={form.description} onChange={e => setForm(v => ({ ...v, description: e.target.value }))} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>{ar ? 'رابط الوجهة HTTPS *' : 'URL de destination HTTPS *'}</Label>
              <Input required type="url" placeholder="https://" value={form.targetUrl} onChange={e => setForm(v => ({ ...v, targetUrl: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>{ar ? 'رابط بنر الحاسوب HTTPS *' : 'URL bannière ordinateur HTTPS *'}</Label>
              <Input required type="url" placeholder="https://" value={form.desktopUrl} onChange={e => setForm(v => ({ ...v, desktopUrl: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>{ar ? 'رابط بنر الهاتف HTTPS *' : 'URL bannière mobile HTTPS *'}</Label>
              <Input required type="url" placeholder="https://" value={form.mobileUrl} onChange={e => setForm(v => ({ ...v, mobileUrl: e.target.value }))} />
            </div>
          </div>
          <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground flex gap-2">
            <FileCheck2 className="h-4 w-4 shrink-0" />
            {ar ? 'المرحلة الأولى مجانية: نراجع التصميم والموضع والتواريخ. لن يُطلب منك الأداء إلا بعد القبول الأولي.' : 'Première étape sans paiement : nous vérifions le visuel, l’emplacement et les dates. Le paiement ne sera demandé qu’après prévalidation.'}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={saving || !selectedPackage}>{saving ? (ar ? 'جارٍ الإرسال...' : 'Envoi...') : (ar ? 'إرسال للقبول الأولي' : 'Envoyer pour prévalidation')}</Button>
            <Button type="button" variant="outline" onClick={() => setShowForm(false)}>{ar ? 'إلغاء' : 'Annuler'}</Button>
          </div>
        </form>
      )}

      {loading ? <p className="py-8 text-center text-muted-foreground">{ar ? 'جارٍ تحميل الحملات...' : 'Chargement...'}</p>
        : campaigns.length === 0 ? <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground"><Megaphone className="h-8 w-8 mx-auto mb-3" />{ar ? 'لم ترسل أي حملة تجارية بعد.' : 'Vous n’avez pas encore soumis de campagne commerciale.'}</div>
        : <div className="grid md:grid-cols-2 gap-4">{campaigns.map(campaign => (
          <article key={campaign.id} className="rounded-xl border bg-card p-4 space-y-3">
            <div className="flex items-start justify-between gap-3"><h3 className="font-semibold">{campaign.title}</h3><span className="text-xs rounded-full bg-muted px-2 py-1">{label(campaign.status)}</span></div>
            <p className="text-sm text-muted-foreground">{campaign.slot === 'top' ? (ar ? 'أعلى الصفحة الرئيسية' : 'Haut de la page d’accueil') : (ar ? 'أسفل الصفحة الرئيسية' : 'Bas de la page d’accueil')} · {new Date(`${campaign.start_date}T12:00:00`).toLocaleDateString(ar ? 'ar-MA' : 'fr-FR')} – {new Date(`${campaign.end_date}T12:00:00`).toLocaleDateString(ar ? 'ar-MA' : 'fr-FR')}</p>
            <div className="flex items-center justify-between text-sm"><span>{ar ? 'حالة الأداء:' : 'Paiement :'} {label(campaign.payment_status)}</span><strong>{Number(campaign.price_amount_mad || 0).toLocaleString(ar ? 'ar-MA' : 'fr-MA')} {campaign.price_currency || 'MAD'}</strong></div>

            {campaign.status === 'preapproved' && campaign.payment_status === 'pending' && (
              <div className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
                <div className="flex items-center gap-2 font-semibold text-sm"><CheckCircle2 className="h-4 w-4 text-primary" />{ar ? 'تم القبول الأولي — يمكنك الآن الأداء' : 'Prévalidée — vous pouvez maintenant payer'}</div>
                {paymentInstructions?.is_enabled && paymentInstructions.rib ? (
                  <>
                    <div className="rounded-md bg-background p-3 text-sm space-y-1">
                      <p><strong>{ar ? 'البنك:' : 'Banque :'} </strong>{paymentInstructions.bank_name}</p>
                      <p><strong>{ar ? 'المستفيد:' : 'Bénéficiaire :'} </strong>{paymentInstructions.beneficiary_name}</p>
                      <p><strong>RIB:</strong> <span className="font-mono break-all">{paymentInstructions.rib}</span></p>
                      {paymentInstructions.iban && <p><strong>IBAN:</strong> <span className="font-mono break-all">{paymentInstructions.iban}</span></p>}
                      {(ar ? paymentInstructions.instructions_ar : paymentInstructions.instructions_fr) && <p className="pt-2 text-muted-foreground">{ar ? paymentInstructions.instructions_ar : paymentInstructions.instructions_fr}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label>{ar ? 'مرجع التحويل (اختياري)' : 'Référence du virement (facultatif)'}</Label>
                      <Input maxLength={100} value={paymentReferences[campaign.id] || ''} onChange={e => setPaymentReferences(v => ({ ...v, [campaign.id]: e.target.value }))} />
                      <Label>{ar ? 'ارفع إثبات الأداء (JPG / PNG / WebP / PDF، 5MB كحد أقصى)' : 'Téléversez la preuve (JPG / PNG / WebP / PDF, 5 Mo max)'}</Label>
                      <Input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setProofFiles(v => ({ ...v, [campaign.id]: e.target.files?.[0] || null }))} />
                      <Button className="w-full" disabled={!proofFiles[campaign.id] || uploadingId === campaign.id} onClick={() => void submitPaymentProof(campaign)}>
                        <UploadCloud className="h-4 w-4 me-2" />{uploadingId === campaign.id ? (ar ? 'جارٍ رفع الإثبات...' : 'Envoi...') : (ar ? 'إرسال إثبات الأداء' : 'Envoyer la preuve')}
                      </Button>
                    </div>
                  </>
                ) : <p className="text-sm text-muted-foreground">{ar ? 'تم القبول الأولي، لكن بيانات التحويل البنكي لم تُضبط بعد من الإدارة. لن نعرض بيانات غير مؤكدة.' : 'La campagne est prévalidée, mais les coordonnées bancaires ne sont pas encore configurées. Aucune coordonnée non vérifiée ne sera affichée.'}</p>}
              </div>
            )}
            {campaign.status === 'preapproved' && campaign.payment_status === 'uploaded' && <p className="rounded-lg bg-muted p-3 text-sm">{ar ? 'تم استلام إثبات الأداء. تنتظر الحملة مراجعة الإدارة.' : 'Preuve reçue. La vérification administrative est en attente.'}</p>}
            {campaign.status === 'preapproved' && campaign.payment_status === 'verified' && <p className="rounded-lg bg-muted p-3 text-sm">{ar ? 'تم التحقق من الأداء. تنتظر الحملة النشر النهائي.' : 'Paiement vérifié. En attente de publication finale.'}</p>}
            {campaign.status === 'active' && <p className="rounded-lg bg-green-500/10 p-3 text-sm text-green-700">{ar ? 'إعلانك منشور الآن على الموقع.' : 'Votre publicité est maintenant publiée sur le site.'}</p>}
            {campaign.status === 'rejected' && <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{ar ? 'تم رفض الطلب. تواصل مع الإدارة لمعرفة السبب.' : 'Demande refusée. Contactez l’administration pour connaître le motif.'}</p>}
            {campaign.status === 'pending_review' && <p className="rounded-lg bg-muted p-3 text-sm">{ar ? 'طلبك قيد مراجعة التصميم والموضع والتواريخ. لا تدفع الآن.' : 'Votre demande est en cours de vérification. Ne payez pas encore.'}</p>}
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><CalendarDays className="h-3.5 w-3.5" />{ar ? 'تاريخ النشر يبقى مرتبطاً بموافقة الإدارة.' : 'La publication reste soumise à validation administrative.'}</div>
          </article>
        ))}</div>}
    </section>
  );
}
