import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, FileCheck2, Megaphone, Plus, RefreshCw } from 'lucide-react';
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
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [schemaReady, setSchemaReady] = useState(false);
  const [schemaUnavailable, setSchemaUnavailable] = useState(false);
  const [form, setForm] = useState({
    title: '', description: '', slot: 'top' as Slot, packageId: '',
    targetUrl: '', desktopUrl: '', mobileUrl: '', startDate: today,
  });
  const [proof, setProof] = useState<File | null>(null);

  const load = useCallback(async () => {
    if (!user?.id) { setLoading(false); return; }
    setLoading(true);
    const db = supabase as any;
    const [campaignResult, inventoryResult, packageResult] = await Promise.all([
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
    ]);

    const failed = campaignResult.error || inventoryResult.error || packageResult.error;
    if (failed) {
      console.error('Commercial ads schema/read failed:', failed);
      setCampaigns([]); setInventory([]); setPackages([]);
      setSchemaReady(false); setSchemaUnavailable(true);
    } else {
      setCampaigns((campaignResult.data || []) as Campaign[]);
      setInventory((inventoryResult.data || []) as Inventory[]);
      setPackages((packageResult.data || []) as PricingPackage[]);
      setSchemaReady(true); setSchemaUnavailable(false);
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => { void load(); }, [load]);

  const availableSlots = useMemo(() => new Set(inventory.map(item => item.slot)), [inventory]);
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
      !isHttps(form.mobileUrl) || form.startDate < today || !endDate || !proof) {
      toast({ title: ar ? 'أكمل البيانات وتأكد من الروابط والموضع والمدة وإثبات الدفع.' : 'Vérifiez les champs, les liens HTTPS, l’emplacement, la durée et la preuve de paiement.', variant: 'destructive' });
      return;
    }
    if (!allowedProofTypes.includes(proof.type) || proof.size > MAX_PROOF_BYTES) {
      toast({ title: ar ? 'الإثبات يجب أن يكون JPG أو PNG أو WebP أو PDF، بحجم لا يتجاوز 5MB.' : 'La preuve doit être JPG, PNG, WebP ou PDF, avec une taille maximale de 5 Mo.', variant: 'destructive' });
      return;
    }

    setSaving(true);
    const campaignId = crypto.randomUUID();
    const bookingId = crypto.randomUUID();
    const extension = proof.type === 'application/pdf' ? 'pdf'
      : proof.type === 'image/png' ? 'png'
      : proof.type === 'image/webp' ? 'webp' : 'jpg';
    const proofPath = `${userId}/${campaignId}/proof.${extension}`;
    let uploaded = false;
    try {
      const { error: uploadError } = await supabase.storage.from(proofBucket)
        .upload(proofPath, proof, { contentType: proof.type, cacheControl: '3600', upsert: false });
      if (uploadError) throw uploadError;
      uploaded = true;

      const { error: submitError } = await (supabase as any).rpc('submit_commercial_ad_booking', {
        p_campaign_id: campaignId,
        p_booking_id: bookingId,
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
        p_payment_proof_path: proofPath,
      });
      if (submitError) throw submitError;

      toast({ title: ar ? 'تم إرسال الحملة والحجز وإثبات الدفع للمراجعة.' : 'Campagne, réservation et preuve de paiement envoyées pour validation.' });
      setShowForm(false); setProof(null);
      setForm({ title: '', description: '', slot: 'top', packageId: '', targetUrl: '', desktopUrl: '', mobileUrl: '', startDate: today });
      await load();
    } catch (error) {
      if (uploaded) await supabase.storage.from(proofBucket).remove([proofPath]);
      console.error('Commercial campaign submission failed:', error);
      toast({
        title: ar ? 'تعذر إرسال الحملة' : 'Envoi de la campagne impossible',
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      });
    } finally { setSaving(false); }
  };

  const label = (value: string | null) => {
    const labels: Record<string, { ar: string; fr: string }> = {
      pending: { ar: 'قيد المراجعة', fr: 'En attente' },
      pending_review: { ar: 'قيد مراجعة الإدارة', fr: 'En attente de validation' },
      active: { ar: 'نشطة', fr: 'Active' },
      rejected: { ar: 'مرفوضة', fr: 'Rejetée' },
      paused: { ar: 'متوقفة', fr: 'En pause' },
      uploaded: { ar: 'تم رفع الإثبات', fr: 'Preuve reçue' },
      verified: { ar: 'تم التحقق من الدفع', fr: 'Paiement vérifié' },
    };
    return labels[value || '']?.[ar ? 'ar' : 'fr'] || value || '—';
  };

  return (
    <section className="space-y-5" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{ar ? 'حملاتي الإعلانية التجارية' : 'Mes campagnes commerciales'}</h2>
          <p className="text-sm text-muted-foreground">{ar ? 'اختر مساحة الشركة والمدة؛ السعر ثابت ومحدد من قاعدة البيانات.' : 'Choisissez l’emplacement et la durée ; le tarif fixe provient de la base de données.'}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={() => void load()} disabled={loading} aria-label={ar ? 'تحديث' : 'Actualiser'}><RefreshCw className="h-4 w-4" /></Button>
          <Button onClick={() => setShowForm(value => !value)} disabled={!schemaReady || inventory.length === 0 || packages.length === 0}><Plus className="h-4 w-4 me-2" />{ar ? 'طلب حملة' : 'Nouvelle campagne'}</Button>
        </div>
      </div>

      {schemaUnavailable && <div role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm">
        {ar ? 'تعذر تحميل إعدادات الإعلانات التجارية. لم يتم استخدام نظام الإعلانات العادية بديلاً.' : 'Impossible de charger les paramètres publicitaires commerciaux. Les annonces classiques ne sont pas utilisées comme solution de remplacement.'}
      </div>}

      {schemaReady && inventory.length === 0 && <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        {ar ? 'لا توجد حالياً مساحات شركات مفعلة للبيع.' : 'Aucun emplacement commercial n’est actuellement ouvert à la réservation.'}
      </p>}

      {showForm && schemaReady && inventory.length > 0 && packages.length > 0 && (
        <form onSubmit={submit} className="rounded-xl border bg-card p-4 sm:p-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2 sm:col-span-2">
              <Label>{ar ? 'اسم الحملة *' : 'Nom de la campagne *'}</Label>
              <Input required maxLength={120} value={form.title} onChange={e => setForm(v => ({ ...v, title: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>{ar ? 'موضع الإعلان' : 'Emplacement'}</Label>
              <select className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm" value={form.slot} onChange={e => setForm(v => ({ ...v, slot: e.target.value as Slot, packageId: '' }))}>
                {(['top', 'bottom'] as Slot[]).filter(slot => availableSlots.has(slot)).map(slot => <option key={slot} value={slot}>{slot === 'top' ? (ar ? 'أعلى الصفحة — Premium' : 'Haut de page — Premium') : (ar ? 'أسفل الصفحة' : 'Bas de page')}</option>)}
              </select>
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
            <div className="space-y-2 sm:col-span-2">
              <Label>{ar ? 'إثبات الدفع (JPG / PNG / WebP / PDF، 5MB كحد أقصى)' : 'Preuve de paiement (JPG / PNG / WebP / PDF, 5 Mo max)'}</Label>
              <Input required type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setProof(e.target.files?.[0] || null)} />
            </div>
          </div>
          <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground flex gap-2">
            <FileCheck2 className="h-4 w-4 shrink-0" />
            {ar ? 'لن يتم نشر البنر تلقائياً. ستراجع الإدارة التصميم وإثبات الدفع والحجز قبل النشر.' : 'La bannière ne sera pas publiée automatiquement. L’administration vérifiera le visuel, le paiement et la réservation.'}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={saving || !selectedPackage}>{saving ? (ar ? 'جارٍ الإرسال...' : 'Envoi...') : (ar ? 'إرسال الحملة وإثبات الدفع' : 'Envoyer la campagne et la preuve')}</Button>
            <Button type="button" variant="outline" onClick={() => setShowForm(false)}>{ar ? 'إلغاء' : 'Annuler'}</Button>
          </div>
        </form>
      )}

      {loading ? <p className="py-8 text-center text-muted-foreground">{ar ? 'جارٍ تحميل الحملات...' : 'Chargement...'}</p>
        : campaigns.length === 0 ? <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground"><Megaphone className="h-8 w-8 mx-auto mb-3" />{ar ? 'لم ترسل أي حملة تجارية بعد.' : 'Vous n’avez pas encore soumis de campagne commerciale.'}</div>
        : <div className="grid md:grid-cols-2 gap-4">{campaigns.map(campaign => <article key={campaign.id} className="rounded-xl border bg-card p-4 space-y-2">
          <div className="flex items-start justify-between gap-3"><h3 className="font-semibold">{campaign.title}</h3><span className="text-xs rounded-full bg-muted px-2 py-1">{label(campaign.status)}</span></div>
          <p className="text-sm text-muted-foreground">{campaign.slot === 'top' ? (ar ? 'أعلى الصفحة' : 'Haut de page') : (ar ? 'أسفل الصفحة' : 'Bas de page')} · {new Date(`${campaign.start_date}T12:00:00`).toLocaleDateString(ar ? 'ar-MA' : 'fr-FR')} – {new Date(`${campaign.end_date}T12:00:00`).toLocaleDateString(ar ? 'ar-MA' : 'fr-FR')}</p>
          <div className="flex items-center justify-between text-sm"><span>{ar ? 'الدفع:' : 'Paiement :'} {label(campaign.payment_status)}</span><strong>{Number(campaign.price_amount_mad || 0).toLocaleString(ar ? 'ar-MA' : 'fr-MA')} {campaign.price_currency || 'MAD'}</strong></div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><CalendarDays className="h-3.5 w-3.5" />{ar ? 'النشر بعد موافقة الإدارة.' : 'Publication après validation administrative.'}</div>
        </article>)}</div>}
    </section>
  );
}
