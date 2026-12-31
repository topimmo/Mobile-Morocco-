import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, FileCheck2, Megaphone, Plus, RefreshCw } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/use-toast';
import type { PageKey } from '@/lib/supabase/ads';

type Props = { language: 'ar' | 'fr' };
type SellableInventory = { page: PageKey; slot: 'top' | 'bottom' };
type Campaign = {
  id: string;
  title: string;
  slot: string;
  start_date: string;
  end_date: string;
  status: string | null;
  payment_status: string | null;
  price_amount_mad: number;
  price_currency: string;
};

const proofBucket = 'commercial-ad-payment-proofs';
const creativeBucket = 'commercial-ad-creatives';
const creativeMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxCreativeBytes = 5 * 1024 * 1024;
const pages: { value: PageKey; ar: string; fr: string }[] = [
  { value: 'home', ar: 'الرئيسية', fr: 'Accueil' },
  { value: 'categories', ar: 'التصنيفات', fr: 'Catégories' },
  { value: 'category', ar: 'صفحة التصنيف', fr: 'Page de catégorie' },
  { value: 'city', ar: 'صفحة المدينة', fr: 'Page de ville' },
  { value: 'listings', ar: 'قائمة الإعلانات', fr: 'Liste des annonces' },
  { value: 'listing_details', ar: 'تفاصيل الإعلان', fr: 'Détail d’annonce' },
  { value: 'repair_shops', ar: 'محلات الإصلاح', fr: 'Ateliers de réparation' },
  { value: 'repair_shop_details', ar: 'تفاصيل محل الإصلاح', fr: 'Détail atelier' },
  { value: 'computer-repair', ar: 'صيانة الحواسيب', fr: 'Réparation informatique' },
  { value: 'services', ar: 'الخدمات', fr: 'Services' },
  { value: 'phones', ar: 'الهواتف', fr: 'Téléphones' },
  { value: 'computers', ar: 'الحواسيب', fr: 'Ordinateurs' },
  { value: 'computer-parts', ar: 'قطع الحواسيب', fr: 'Pièces informatiques' },
  { value: 'stores', ar: 'المتاجر', fr: 'Boutiques' },
  { value: 'store_details', ar: 'تفاصيل المتجر', fr: 'Détail boutique' },
  { value: 'spare_parts', ar: 'قطع الغيار', fr: 'Pièces détachées' },
  { value: 'equipment', ar: 'المعدات', fr: 'Équipements' },
  { value: 'advertise', ar: 'صفحة الإعلان', fr: 'Page publicitaire' },
  { value: 'item_details', ar: 'تفاصيل المنتج', fr: 'Détail produit' },
];

export function CommercialCampaignManager({ language }: Props) {
  const ar = language === 'ar';
  const { user } = useAuth();
  const today = new Date().toISOString().slice(0, 10);
  const defaultStart = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const defaultEnd = new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 10);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [inventory, setInventory] = useState<SellableInventory[]>([]);
  const [pricingPackages, setPricingPackages] = useState<{ slot: string; duration_days: number; price_mad: number; name_ar: string; name_fr: string }[]>([]);
  const [paymentInstructions, setPaymentInstructions] = useState<{ bank_name: string; beneficiary_name: string; rib: string; iban: string | null; instructions_ar: string | null; instructions_fr: string | null } | null>(null);
  const [proofFiles, setProofFiles] = useState<Record<string, File>>({});
  const [desktopCreativeFile, setDesktopCreativeFile] = useState<File | null>(null);
  const [mobileCreativeFile, setMobileCreativeFile] = useState<File | null>(null);
  const [paymentReferences, setPaymentReferences] = useState<Record<string, string>>({});
  const [proofSavingId, setProofSavingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [schemaReady, setSchemaReady] = useState(false);
  const [schemaUnavailable, setSchemaUnavailable] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    page: 'home' as PageKey,
    slot: 'top',
    targetUrl: '',
    desktopUrl: '',
    mobileUrl: '',
    startDate: defaultStart,
    endDate: defaultEnd,
  });

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await (supabase as any)
      .from('ad_campaigns')
      .select('id,title,slot,start_date,end_date,status,payment_status,price_amount_mad,price_currency')
      .eq('advertiser_id', user?.id || '')
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) {
      console.error('Commercial advertiser schema/read failed:', error);
      setCampaigns([]);
      setInventory([]);
      setSchemaReady(false);
      setSchemaUnavailable(true);
    } else {
      setCampaigns((data || []) as Campaign[]);
      const packageResult = await (supabase as any).from('ad_pricing_packages').select('slot,duration_days,price_mad,name_ar,name_fr').eq('is_active', true);
      if (packageResult.error) {
        console.error('Commercial pricing packages load failed:', packageResult.error);
        setPricingPackages([]);
        setInventory([]);
        setSchemaReady(false);
        setSchemaUnavailable(true);
        setLoading(false);
        return;
      }
      setPricingPackages((packageResult.data || []) as typeof pricingPackages);
      const needsPaymentInstructions = ((data || []) as Campaign[]).some(campaign => campaign.status === 'preapproved' && campaign.payment_status === 'pending');
      if (needsPaymentInstructions) {
        const instructionResult = await (supabase as any).from('commercial_ad_payment_instructions')
          .select('bank_name,beneficiary_name,rib,iban,instructions_ar,instructions_fr')
          .eq('id', true).eq('is_enabled', true).maybeSingle();
        if (instructionResult.error) {
          console.error('Commercial payment instructions load failed:', instructionResult.error);
          setPaymentInstructions(null);
        } else {
          setPaymentInstructions(instructionResult.data);
        }
      } else {
        setPaymentInstructions(null);
      }
      const inventoryResult = await (supabase as any)
        .from('banner_slots')
        .select('page,slot')
        .eq('is_active', true)
        .eq('sales_enabled', true)
        .not('verified_at', 'is', null);
      if (inventoryResult.error) {
        console.error('Commercial sellable inventory read failed:', inventoryResult.error);
        setInventory([]);
        setSchemaReady(false);
        setSchemaUnavailable(true);
      } else {
        setInventory((inventoryResult.data || []) as SellableInventory[]);
        setSchemaReady(true);
        setSchemaUnavailable(false);
      }
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!inventory.length) return;
    const currentAvailable = inventory.some((item) => item.page === form.page && item.slot === form.slot);
    if (!currentAvailable) {
      setForm((current) => ({ ...current, page: inventory[0].page, slot: inventory[0].slot }));
    }
  }, [inventory, form.page, form.slot]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    const userId = authData.user?.id;
    if (authError || !userId) {
      toast({ title: ar ? 'يرجى تسجيل الدخول مجدداً' : 'Veuillez vous reconnecter', variant: 'destructive' });
      return;
    }

    const validHttps = (value: string) => {
      try {
        const url = new URL(value);
        return url.protocol === 'https:' && !url.username && !url.password;
      } catch { return false; }
    };
    const durationDays = Math.round((Date.parse(form.endDate) - Date.parse(form.startDate)) / 86400000) + 1;
    const selectedPackage = pricingPackages.find((item) => item.slot === form.slot && item.duration_days === durationDays);
    const validCreative = (file: File | null, url: string) => file
      ? creativeMimeTypes.includes(file.type) && file.size > 0 && file.size <= maxCreativeBytes
      : validHttps(url);
    if (
      !schemaReady || !form.title.trim() ||
      !validHttps(form.targetUrl) ||
      !validCreative(desktopCreativeFile, form.desktopUrl) ||
      !validCreative(mobileCreativeFile, form.mobileUrl) ||
      form.startDate < today || form.endDate < form.startDate || !selectedPackage
    ) {
      toast({ title: ar ? 'أكمل البيانات واختر مدة متاحة ضمن باقات الأسعار.' : 'Complétez les champs et choisissez une durée correspondant à un forfait disponible.', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const campaignId = crypto.randomUUID();
    const bookingId = crypto.randomUUID();
    const uploadedCreativePaths: string[] = [];
    try {
      const uploadCreative = async (file: File | null, externalUrl: string, variant: 'desktop' | 'mobile') => {
        if (!file) return externalUrl.trim();
        const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
        const path = `${userId}/${campaignId}/${variant}.${extension}`;
        const { error } = await supabase.storage.from(creativeBucket).upload(path, file, {
          contentType: file.type,
          cacheControl: '31536000',
          upsert: false,
        });
        if (error) throw error;
        uploadedCreativePaths.push(path);
        const { data } = supabase.storage.from(creativeBucket).getPublicUrl(path);
        if (!data.publicUrl) throw new Error('Uploaded banner URL is unavailable.');
        return data.publicUrl;
      };
      const desktopUrl = await uploadCreative(desktopCreativeFile, form.desktopUrl, 'desktop');
      const mobileUrl = await uploadCreative(mobileCreativeFile, form.mobileUrl, 'mobile');
      const db = supabase as any;
      const { error: submitError } = await db.rpc('submit_commercial_ad_booking', {
        p_campaign_id: campaignId,
        p_booking_id: bookingId,
        p_title: form.title.trim(),
        p_description: form.description.trim(),
        p_page: form.page,
        p_slot: form.slot,
        p_target_url: form.targetUrl.trim(),
        p_banner_desktop_url: desktopUrl,
        p_banner_mobile_url: mobileUrl,
        p_start_date: form.startDate,
        p_end_date: form.endDate,
        p_fixed_total: Number(selectedPackage.price_mad),
        p_payment_proof_path: null,
      });
      if (submitError) throw submitError;

      toast({ title: ar ? 'تم إرسال طلب الحملة والحجز للموافقة الأولية.' : 'Demande de campagne et réservation envoyées pour prévalidation.' });
      setShowForm(false);
      setForm({ title: '', description: '', page: 'home', slot: 'top', targetUrl: '', desktopUrl: '', mobileUrl: '', startDate: defaultStart, endDate: defaultEnd });
      setDesktopCreativeFile(null);
      setMobileCreativeFile(null);
      await load();
    } catch (error) {
      if (uploadedCreativePaths.length) {
        const { error: cleanupError } = await supabase.storage.from(creativeBucket).remove(uploadedCreativePaths);
        if (cleanupError) console.error('Failed to clean up unlinked commercial creatives:', cleanupError);
      }
      console.error('Commercial campaign submission failed:', error);
      toast({
        title: ar ? 'تعذر إرسال الحملة' : 'Envoi de la campagne impossible',
        description: error instanceof Error ? error.message : (ar ? 'تحقق من إعدادات قاعدة البيانات والتخزين.' : 'Vérifiez la configuration de la base et du stockage.'),
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const submitPaymentProof = async (campaign: Campaign) => {
    const file = proofFiles[campaign.id];
    if (!user?.id || campaign.status !== 'preapproved' || campaign.payment_status !== 'pending' || !paymentInstructions) return;
    if (!file || !['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      toast({ title: ar ? 'اختر إثباتاً بصيغة JPG أو PNG أو WebP أو PDF وبحجم لا يتجاوز 5 ميغابايت.' : 'Choisissez une preuve JPG, PNG, WebP ou PDF de 5 Mo maximum.', variant: 'destructive' });
      return;
    }
    setProofSavingId(campaign.id);
    const extension = file.type === 'application/pdf' ? 'pdf' : file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const proofPath = `${user.id}/${campaign.id}/proof.${extension}`;
    try {
      const { error: uploadError } = await supabase.storage.from(proofBucket).upload(proofPath, file, { contentType: file.type, cacheControl: '3600', upsert: false });
      if (uploadError) throw uploadError;
      const { error } = await (supabase as any).rpc('submit_commercial_ad_payment_proof', {
        p_campaign_id: campaign.id,
        p_payment_method: 'bank_transfer',
        p_payment_reference: paymentReferences[campaign.id]?.trim() || null,
        p_payment_proof_path: proofPath,
      });
      if (error) {
        await supabase.storage.from(proofBucket).remove([proofPath]);
        throw error;
      }
      toast({ title: ar ? 'تم إرسال إثبات التحويل للمراجعة.' : 'Preuve de virement envoyée pour vérification.' });
      setProofFiles(current => { const next = { ...current }; delete next[campaign.id]; return next; });
      await load();
    } catch (error) {
      console.error('Commercial payment proof submission failed:', error);
      toast({ title: ar ? 'تعذر إرسال إثبات التحويل' : 'Envoi de la preuve impossible', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    } finally {
      setProofSavingId(null);
    }
  };

  const label = (value: string | null) => {
    const labels: Record<string, { ar: string; fr: string }> = {
      pending: { ar: 'قيد المراجعة', fr: 'En attente' },
      pending_review: { ar: 'بانتظار الموافقة الأولية', fr: 'En attente de prévalidation' },
      preapproved: { ar: 'مقبولة مبدئياً - بانتظار التحويل', fr: 'Prévalidée – paiement attendu' },
      submitted: { ar: 'تم الإرسال', fr: 'Soumise' },
      active: { ar: 'نشطة', fr: 'Active' },
      rejected: { ar: 'مرفوضة', fr: 'Rejetée' },
      paused: { ar: 'متوقفة', fr: 'En pause' },
      uploaded: { ar: 'تم رفع الإثبات بانتظار التحقق', fr: 'Preuve reçue, en attente de vérification' },
      verified: { ar: 'تم التحقق', fr: 'Vérifié' },
      unverified: { ar: 'غير متحقق', fr: 'Non vérifié' },
    };
    return labels[value || '']?.[ar ? 'ar' : 'fr'] || value || '—';
  };

  return (
    <section className="space-y-5" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{ar ? 'حملاتي الإعلانية التجارية' : 'Mes campagnes commerciales'}</h2>
          <p className="text-sm text-muted-foreground">{ar ? 'حجز مساحة موجودة، بسعر ثابت بالدرهم، مع إرسال إثبات التحويل للمراجعة اليدوية.' : 'Réservez un emplacement existant à prix fixe en MAD, avec vérification manuelle du virement.'}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={() => void load()} disabled={loading} aria-label={ar ? 'تحديث' : 'Actualiser'}><RefreshCw className="h-4 w-4" /></Button>
          <Button onClick={() => setShowForm(value => !value)} disabled={!schemaReady || inventory.length === 0}><Plus className="h-4 w-4 me-2" />{ar ? 'طلب حملة' : 'Nouvelle campagne'}</Button>
        </div>
      </div>

      {schemaUnavailable && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm">
          {ar ? 'نظام الحملات التجارية غير مهيأ بعد. لن نستخدم نظام الإعلانات العادية كبديل. يلزم تطبيق ومراجعة ترحيل قاعدة البيانات وسياسات التخزين أولاً.' : 'Le système commercial n’est pas encore configuré. Les annonces ordinaires ne seront pas utilisées comme solution de remplacement. La migration SQL et les règles Storage doivent d’abord être appliquées et vérifiées.'}
        </div>
      )}

      {schemaReady && inventory.length === 0 && <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{ar ? 'لا توجد حالياً مواضع موجودة تم التحقق منها وتفعيلها للبيع. لن يتم إنشاء أي موضع جديد.' : 'Aucun emplacement existant n’est actuellement vérifié et activé à la vente. Aucun nouvel emplacement ne sera créé.'}</p>}

      {showForm && schemaReady && inventory.length > 0 && (
        <form onSubmit={submit} className="rounded-xl border bg-card p-4 sm:p-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2"><Label>{ar ? 'اسم الحملة *' : 'Nom de la campagne *'}</Label><Input required maxLength={120} value={form.title} onChange={e => setForm(v => ({ ...v, title: e.target.value }))} /></div>

            <div className="space-y-2"><Label>{ar ? 'صفحة العرض' : 'Page'}</Label><select className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm" value={form.page} onChange={e => { const page = e.target.value as PageKey; const firstSlot = inventory.find(item => item.page === page)?.slot || 'top'; setForm(v => ({ ...v, page, slot: firstSlot })); }}>{pages.filter(page => inventory.some(item => item.page === page.value)).map(page => <option key={page.value} value={page.value}>{ar ? page.ar : page.fr}</option>)}</select></div>
            <div className="space-y-2"><Label>{ar ? 'الموضع الموجود' : 'Emplacement existant'}</Label><select className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm" value={form.slot} onChange={e => setForm(v => ({ ...v, slot: e.target.value as 'top' | 'bottom' }))}>{inventory.filter(item => item.page === form.page).map(item => <option key={item.slot} value={item.slot}>{item.slot === 'top' ? (ar ? 'أعلى الصفحة' : 'Haut de page') : (ar ? 'أسفل الصفحة' : 'Bas de page')}</option>)}</select></div>
            <div className="space-y-2"><Label>{ar ? 'تاريخ البداية' : 'Date de début'}</Label><Input required type="date" min={today} value={form.startDate} onChange={e => setForm(v => ({ ...v, startDate: e.target.value }))} /></div>
            <div className="space-y-2"><Label>{ar ? 'تاريخ النهاية' : 'Date de fin'}</Label><Input required type="date" min={form.startDate} value={form.endDate} onChange={e => setForm(v => ({ ...v, endDate: e.target.value }))} /></div>
            <div className="sm:col-span-2 rounded-lg bg-muted/50 p-3 text-sm">{(() => { const days = Math.round((Date.parse(form.endDate) - Date.parse(form.startDate)) / 86400000) + 1; const pack = pricingPackages.find(item => item.slot === form.slot && item.duration_days === days); return pack ? <><strong>{ar ? pack.name_ar : pack.name_fr}</strong><span className="ms-2">{Number(pack.price_mad).toLocaleString(ar ? 'ar-MA' : 'fr-FR')} MAD</span></> : (ar ? 'لا توجد باقة سعرية لهذه المدة. اختر 7 أو 15 أو 30 أو 60 أو 90 يوماً.' : 'Aucun forfait pour cette durée. Choisissez 7, 15, 30, 60 ou 90 jours.'); })()}</div>
            <div className="space-y-2 sm:col-span-2"><Label>{ar ? 'وصف مختصر' : 'Description'}</Label><Input maxLength={500} value={form.description} onChange={e => setForm(v => ({ ...v, description: e.target.value }))} /></div>
            <div className="space-y-2 sm:col-span-2"><Label>{ar ? 'رابط الوجهة HTTPS *' : 'URL de destination HTTPS *'}</Label><Input required type="url" placeholder="https://" value={form.targetUrl} onChange={e => setForm(v => ({ ...v, targetUrl: e.target.value }))} /></div>
            <div className="space-y-2"><Label>{ar ? 'بانر الحاسوب *' : 'Bannière ordinateur *'}</Label><Input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setDesktopCreativeFile(e.target.files?.[0] || null)} /><p className="text-xs text-muted-foreground">{ar ? 'JPG أو PNG أو WebP، حتى 5 ميغابايت. أو أدخل رابط HTTPS.' : 'JPG, PNG ou WebP, 5 Mo maximum. Ou saisissez une URL HTTPS.'}</p><Input type="url" placeholder="https://" value={form.desktopUrl} onChange={e => setForm(v => ({ ...v, desktopUrl: e.target.value }))} required={!desktopCreativeFile} /></div>
            <div className="space-y-2"><Label>{ar ? 'بانر الهاتف *' : 'Bannière mobile *'}</Label><Input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setMobileCreativeFile(e.target.files?.[0] || null)} /><p className="text-xs text-muted-foreground">{ar ? 'JPG أو PNG أو WebP، حتى 5 ميغابايت. أو أدخل رابط HTTPS.' : 'JPG, PNG ou WebP, 5 Mo maximum. Ou saisissez une URL HTTPS.'}</p><Input type="url" placeholder="https://" value={form.mobileUrl} onChange={e => setForm(v => ({ ...v, mobileUrl: e.target.value }))} required={!mobileCreativeFile} /></div>
          </div>
          <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground flex gap-2"><FileCheck2 className="h-4 w-4 shrink-0" />{ar ? 'هذه مرحلة الطلب والحجز فقط. بعد الموافقة الأولية ستتمكن من إرسال إثبات التحويل. لا ينشر الإعلان إلا بعد التحقق اليدوي والموافقة النهائية.' : 'Cette première étape crée la demande et la réservation. Après prévalidation, vous pourrez envoyer la preuve de virement. La campagne ne sera publiée qu’après vérification manuelle et approbation finale.'}</div>
          <div className="flex flex-wrap gap-2"><Button type="submit" disabled={saving}>{saving ? (ar ? 'جارٍ الإرسال...' : 'Envoi...') : (ar ? 'إرسال الطلب وإثبات التحويل' : 'Envoyer la demande et la preuve')}</Button><Button type="button" variant="outline" onClick={() => setShowForm(false)}>{ar ? 'إلغاء' : 'Annuler'}</Button></div>
        </form>
      )}

      {loading ? <p className="py-8 text-center text-muted-foreground">{ar ? 'جارٍ تحميل الحملات...' : 'Chargement...'}</p>
        : campaigns.length === 0 ? <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground"><Megaphone className="h-8 w-8 mx-auto mb-3" />{ar ? 'لم ترسل أي حملة تجارية بعد.' : 'Vous n’avez pas encore soumis de campagne commerciale.'}</div>
        : <div className="grid md:grid-cols-2 gap-4">{campaigns.map(campaign => <article key={campaign.id} className="rounded-xl border bg-card p-4 space-y-2"><div className="flex items-start justify-between gap-3"><h3 className="font-semibold">{campaign.title}</h3><span className="text-xs rounded-full bg-muted px-2 py-1">{label(campaign.status)}</span></div><p className="text-sm text-muted-foreground">{campaign.slot} · {new Date(campaign.start_date).toLocaleDateString(ar ? 'ar-MA' : 'fr-FR')} – {new Date(campaign.end_date).toLocaleDateString(ar ? 'ar-MA' : 'fr-FR')}</p><div className="flex items-center justify-between text-sm"><span>{ar ? 'الدفع:' : 'Paiement :'} {label(campaign.payment_status)}</span><strong>{Number(campaign.price_amount_mad || 0).toLocaleString(ar ? 'ar-MA' : 'fr-FR')} {campaign.price_currency || 'MAD'}</strong></div>{campaign.status === 'preapproved' && campaign.payment_status === 'pending' && <div className="rounded-lg border p-3 space-y-3"><h4 className="font-medium">{ar ? 'تمت الموافقة الأولية — إتمام التحويل البنكي' : 'Prévalidation accordée — effectuer le virement'}</h4>{paymentInstructions ? <><div className="text-sm space-y-1"><p><strong>{ar ? 'البنك:' : 'Banque :'} </strong>{paymentInstructions.bank_name}</p><p><strong>{ar ? 'المستفيد:' : 'Bénéficiaire :'} </strong>{paymentInstructions.beneficiary_name}</p><p><strong>RIB : </strong><span dir="ltr">{paymentInstructions.rib}</span></p>{paymentInstructions.iban && <p><strong>IBAN : </strong><span dir="ltr">{paymentInstructions.iban}</span></p>}{(ar ? paymentInstructions.instructions_ar : paymentInstructions.instructions_fr) && <p className="text-muted-foreground">{ar ? paymentInstructions.instructions_ar : paymentInstructions.instructions_fr}</p>}</div><div className="space-y-2"><Label>{ar ? 'مرجع التحويل (اختياري)' : 'Référence du virement (facultatif)'}</Label><Input maxLength={100} value={paymentReferences[campaign.id] || ''} onChange={e => setPaymentReferences(current => ({ ...current, [campaign.id]: e.target.value }))} /><Label>{ar ? 'إثبات التحويل (JPG / PNG / WebP / PDF، 5MB)' : 'Preuve de virement (JPG / PNG / WebP / PDF, 5 Mo)'}</Label><Input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => { const file = e.target.files?.[0]; if (file) setProofFiles(current => ({ ...current, [campaign.id]: file })); }} /><Button type="button" disabled={!proofFiles[campaign.id] || proofSavingId === campaign.id} onClick={() => void submitPaymentProof(campaign)}>{proofSavingId === campaign.id ? (ar ? 'جارٍ الإرسال...' : 'Envoi...') : (ar ? 'إرسال إثبات التحويل' : 'Envoyer la preuve')}</Button></div></> : <p className="text-sm text-amber-700">{ar ? 'بيانات التحويل البنكي غير مهيأة من الإدارة بعد. سيتم إتاحة رفع الإثبات عند إضافتها.' : 'Les coordonnées bancaires ne sont pas encore configurées par l’administration. Le dépôt de preuve sera disponible dès leur ajout.'}</p>}</div>}{campaign.status !== 'active' && <div className="text-xs text-muted-foreground flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{ar ? 'لن يتم النشر قبل اكتمال الموافقات والتحقق اليدوي.' : 'La campagne ne sera publiée qu’après toutes les validations manuelles.'}</div>}</article>)}</div>}
    </section>
  );
}
