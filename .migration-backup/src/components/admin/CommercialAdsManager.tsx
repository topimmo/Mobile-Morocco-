import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock3, ExternalLink, RefreshCw, ShieldAlert } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/use-toast';

type Props = { language: 'ar' | 'fr' };
type Campaign = {
  id: string;
  advertiser_id: string;
  title: string;
  description: string | null;
  slot: string;
  target_url: string;
  banner_desktop_url: string | null;
  banner_mobile_url: string | null;
  payment_status: string | null;
  payment_proof_url: string | null;
  status: string | null;
  start_date: string;
  end_date: string;
  pricing_model: string | null;
  currency: string | null;
  fixed_total: number | null;
  creative_approved_at: string | null;
  creative_approved_by: string | null;
  payment_verified_at: string | null;
  payment_verified_by: string | null;
  approved_at: string | null;
  approved_by: string | null;
};
type InventorySlot = {
  id: string;
  page: string;
  slot: string;
  is_active: boolean | null;
  desktop_sizes: string[];
  mobile_sizes: string[];
  inventory_key: string | null;
  sales_enabled: boolean;
  verified_at: string | null;
  verified_by: string | null;
};
type Booking = {
  id: string;
  campaign_id: string;
  page: string;
  slot: string;
  start_date: string;
  end_date: string;
  status: string | null;
  approved_at: string | null;
  approved_by: string | null;
  hold_expires_at: string | null;
};

const requiredCampaignColumns = [
  'creative_approved_at',
  'creative_approved_by',
  'payment_verified_at',
  'payment_verified_by',
  'approved_at',
  'approved_by',
  'pricing_model',
  'fixed_total',
  'currency',
];

export function CommercialAdsManager({ language }: Props) {
  const ar = language === 'ar';
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [inventory, setInventory] = useState<InventorySlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [schemaReady, setSchemaReady] = useState(false);
  const [schemaError, setSchemaError] = useState(false);
  const [proofLinks, setProofLinks] = useState<Record<string, string>>({});
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setSchemaError(false);
    const db = supabase as any;
    const campaignResult = await db
      .from('ad_campaigns')
      .select('id,advertiser_id,title,description,slot,target_url,banner_desktop_url,banner_mobile_url,payment_status,payment_proof_url,status,start_date,end_date,pricing_model,currency,fixed_total,creative_approved_at,creative_approved_by,payment_verified_at,payment_verified_by,approved_at,approved_by')
      .order('created_at', { ascending: false })
      .limit(100);

    if (campaignResult.error) {
      console.error('Commercial campaign schema/read failed:', campaignResult.error);
      setCampaigns([]);
      setBookings([]);
      setInventory([]);
      setSchemaReady(false);
      setSchemaError(true);
      setLoading(false);
      return;
    }

    const rows = (campaignResult.data || []) as Campaign[];
    setPriceDrafts(Object.fromEntries(rows.map((row) => [row.id, String(row.fixed_total ?? '')])));
    const proofRows = rows.filter((row) => row.payment_proof_url);
    if (proofRows.length) {
      const { data: signedProofs, error: signedProofError } = await supabase.storage
        .from('commercial-ad-payment-proofs')
        .createSignedUrls(proofRows.map((row) => row.payment_proof_url as string), 300);
      if (signedProofError) {
        console.error('Unable to create private payment proof URLs:', signedProofError);
        setProofLinks({});
      } else {
        const campaignByPath = new Map(proofRows.map((row) => [row.payment_proof_url as string, row.id]));
        setProofLinks(Object.fromEntries((signedProofs || []).flatMap((proof) => {
          const campaignId = campaignByPath.get(proof.path);
          return proof.signedUrl && campaignId ? [[campaignId, proof.signedUrl] as const] : [];
        })));
      }
    } else {
      setProofLinks({});
    }
    const inventoryResult = await db
      .from('banner_slots')
      .select('id,page,slot,is_active,desktop_sizes,mobile_sizes,inventory_key,sales_enabled,verified_at,verified_by')
      .order('page', { ascending: true })
      .order('slot', { ascending: true });
    if (inventoryResult.error) {
      console.error('Commercial inventory schema/read failed:', inventoryResult.error);
      setCampaigns(rows);
      setBookings([]);
      setInventory([]);
      setSchemaReady(false);
      setSchemaError(true);
      setLoading(false);
      return;
    }
    setInventory((inventoryResult.data || []) as InventorySlot[]);

    const bookingResult = await db
      .from('ad_bookings')
      .select('id,campaign_id,page,slot,start_date,end_date,status,approved_at,approved_by,hold_expires_at')
      .order('created_at', { ascending: false })
      .limit(200);

    if (bookingResult.error) {
      console.error('Commercial booking schema/read failed:', bookingResult.error);
      setCampaigns(rows);
      setBookings([]);
      setSchemaReady(false);
      setSchemaError(true);
      setLoading(false);
      return;
    }

    const columnsExist = rows.length === 0 || requiredCampaignColumns.every((key) =>
      Object.prototype.hasOwnProperty.call(rows[0], key)
    );
    setCampaigns(rows);
    setBookings((bookingResult.data || []) as Booking[]);
    setSchemaReady(columnsExist);
    setSchemaError(!columnsExist);
    setSchemaError(!columnsExist);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const bookingByCampaign = useMemo(() => {
    const grouped = new Map<string, Booking[]>();
    bookings.forEach((booking) => {
      grouped.set(booking.campaign_id, [...(grouped.get(booking.campaign_id) || []), booking]);
    });
    return grouped;
  }, [bookings]);

  const toggleInventorySales = async (slot: InventorySlot) => {
    if (!schemaReady) return;
    const enabling = !slot.sales_enabled;
    if (enabling) {
      if (!slot.is_active || !slot.desktop_sizes?.length || !slot.mobile_sizes?.length) {
        toast({ title: ar ? 'لا يمكن بيع هذا الموضع قبل تفعيله وتحديد مقاساته.' : 'Activez cet emplacement et définissez ses formats avant de le commercialiser.', variant: 'destructive' });
        return;
      }
      const duplicate = inventory.some((other) =>
        other.id !== slot.id && other.page === slot.page && other.slot === slot.slot && other.sales_enabled
      );
      if (duplicate) {
        toast({ title: ar ? 'يوجد موضع تجاري مفعل بالفعل لهذه الصفحة والمكان.' : 'Un emplacement commercial est déjà activé pour cette page et cette position.', variant: 'destructive' });
        return;
      }
    }

    setBusyId(slot.id);
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user?.id) throw authError || new Error('Admin session unavailable');
      const inventoryKey = slot.inventory_key || `${slot.page}:${slot.slot}:${slot.id}`;
      const { data, error } = await (supabase as any).from('banner_slots')
        .update({
          sales_enabled: enabling,
          ...(enabling ? { inventory_key: inventoryKey, verified_at: new Date().toISOString(), verified_by: authData.user.id } : {}),
        })
        .eq('id', slot.id).select('id').maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('No inventory row updated; check admin RLS policy');
      toast({ title: enabling ? (ar ? 'تم التحقق من الموضع وتفعيله للبيع.' : 'Emplacement vérifié et activé à la vente.') : (ar ? 'تم إيقاف بيع هذا الموضع.' : 'Vente de cet emplacement désactivée.') });
      await load();
    } catch (error) {
      console.error('Commercial inventory update failed:', error);
      toast({ title: ar ? 'تعذر تحديث الموضع' : 'Mise à jour de l’emplacement impossible', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    } finally {
      setBusyId(null);
    }
  };

  const runAction = async (
    campaign: Campaign,
    action: 'creative' | 'payment' | 'publish',
    booking?: Booking,
  ) => {
    if (!schemaReady || !campaign.id) return;
    setBusyId(campaign.id);
    const db = supabase as any;
    const { data: authData, error: authError } = await supabase.auth.getUser();
    const adminId = authData.user?.id;
    if (authError || !adminId) {
      setBusyId(null);
      toast({ title: ar ? 'تعذر التحقق من جلسة الإدارة' : 'Session administrateur indisponible', variant: 'destructive' });
      return;
    }

    try {
      if (action === 'creative') {
        for (const creativeUrl of [campaign.banner_desktop_url, campaign.banner_mobile_url, campaign.target_url]) {
          if (!creativeUrl || new URL(creativeUrl).protocol !== 'https:') throw new Error('All creative and destination URLs must be valid HTTPS links');
        }
        const { data, error } = await db.from('ad_campaigns')
          .update({ creative_approved_at: new Date().toISOString(), creative_approved_by: adminId })
          .eq('id', campaign.id).select('id').maybeSingle();
        if (error) throw error;
        if (!data) throw new Error('No campaign updated; check admin RLS policy');
      }

      if (action === 'payment') {
        if (!campaign.payment_proof_url) throw new Error('Payment proof is missing');
        const { data, error } = await db.from('ad_campaigns')
          .update({ payment_status: 'verified', payment_verified_at: new Date().toISOString(), payment_verified_by: adminId })
          .eq('id', campaign.id).select('id').maybeSingle();
        if (error) throw error;
        if (!data) throw new Error('No campaign updated; check admin RLS policy');
      }

      if (action === 'publish') {
        if (!['pending_review', 'approved'].includes(campaign.status || '')) {
          throw new Error('Campaign is not in a publishable review state');
        }
        if (campaign.pricing_model !== 'fixed' || !campaign.start_date || !campaign.end_date || campaign.end_date < campaign.start_date || campaign.end_date < new Date().toISOString().slice(0, 10)) {
          throw new Error('Only valid fixed-price campaigns can be published');
        }
        if (!booking || booking.status !== 'confirmed' || !booking.approved_at || !booking.approved_by) {
          throw new Error('Booking must be approved first');
        }
        if (!campaign.creative_approved_at || !campaign.creative_approved_by) {
          throw new Error('Creative must be approved first');
        }
        if (campaign.payment_status !== 'verified' || !campaign.payment_verified_at || !campaign.payment_verified_by) {
          throw new Error('Payment must be verified first');
        }
        const { data, error } = await db.from('ad_campaigns')
          .update({ status: 'active', approved_at: new Date().toISOString(), approved_by: adminId })
          .eq('id', campaign.id).select('id').maybeSingle();
        if (error) throw error;
        if (!data) throw new Error('No campaign updated; check admin RLS policy');
      }

      toast({ title: ar ? 'تم حفظ الإجراء بنجاح' : 'Action enregistrée' });
      await load();
    } catch (error) {
      console.error('Commercial campaign admin action failed:', error);
      toast({
        title: ar ? 'تعذر تنفيذ الإجراء' : 'Action impossible',
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      });
    } finally {
      setBusyId(null);
    }
  };

  const savePrice = async (campaign: Campaign) => {
    const amount = Number(priceDrafts[campaign.id]);
    if (!Number.isFinite(amount) || amount <= 0 || !['pending_review', 'approved'].includes(campaign.status || '')) {
      toast({ title: ar ? 'أدخل سعراً موجباً لحملة غير منشورة.' : 'Saisissez un montant positif pour une campagne non publiée.', variant: 'destructive' });
      return;
    }
    setBusyId(campaign.id);
    try {
      const { data, error } = await (supabase as any).from('ad_campaigns')
        .update({ fixed_total: amount, currency: 'MAD' })
        .eq('id', campaign.id).select('id').maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('No campaign updated; check admin RLS policy');
      toast({ title: ar ? 'تم تحديث السعر الثابت بالدرهم.' : 'Tarif fixe en MAD mis à jour.' });
      await load();
    } catch (error) {
      console.error('Commercial campaign price update failed:', error);
      toast({ title: ar ? 'تعذر تحديث السعر' : 'Mise à jour du tarif impossible', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    } finally {
      setBusyId(null);
    }
  };

  const approveBooking = async (booking: Booking) => {
    if (!schemaReady) return;
    if (booking.hold_expires_at && Date.parse(booking.hold_expires_at) <= Date.now()) {
      toast({ title: ar ? 'انتهت مهلة الحجز؛ اطلب حجزاً جديداً.' : 'La réservation a expiré. Soumettez une nouvelle demande.', variant: 'destructive' });
      return;
    }
    setBusyId(booking.campaign_id);
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user?.id) throw authError || new Error('Admin session unavailable');
      const db = supabase as any;
      const { data, error } = await db.from('ad_bookings')
        .update({ status: 'confirmed', approved_at: new Date().toISOString(), approved_by: authData.user.id, hold_expires_at: null })
        .eq('id', booking.id).select('id').maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('No booking updated; check admin RLS policy');
      toast({ title: ar ? 'تمت الموافقة على الحجز' : 'Réservation approuvée' });
      await load();
    } catch (error) {
      console.error('Commercial booking approval failed:', error);
      toast({ title: ar ? 'تعذرت الموافقة على الحجز' : 'Approbation impossible', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    } finally {
      setBusyId(null);
    }
  };

  const date = (value: string) => new Date(value).toLocaleDateString(ar ? 'ar-MA' : 'fr-FR');
  const status = (value: string | null | undefined) => value || (ar ? 'غير محدد' : 'Non défini');

  return (
    <section className="space-y-5" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{ar ? 'الحملات الإعلانية التجارية' : 'Campagnes commerciales'}</h2>
          <p className="text-sm text-muted-foreground">{ar ? 'مراجعة التصميم والحجز وإثبات التحويل ثم الموافقة النهائية على النشر.' : 'Validez la création, la réservation, le paiement puis la publication.'}</p>
        </div>
        <Button type="button" variant="outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw className="h-4 w-4 me-2" />{ar ? 'تحديث' : 'Actualiser'}
        </Button>
      </div>

      <div className="rounded-xl border bg-card p-4 sm:p-5 space-y-3">
        <div>
          <h3 className="font-semibold">{ar ? 'المواضع الموجودة في الموقع' : 'Emplacements déjà présents sur le site'}</h3>
          <p className="text-xs text-muted-foreground">{ar ? 'هذه القائمة لا تنشئ مواضع جديدة. لا يمكن تفعيل البيع إلا لموضع موجود ونشط ومحدد المقاسات.' : 'Cette liste ne crée aucun nouvel emplacement. Seuls les emplacements existants, actifs et avec formats définis peuvent être commercialisés.'}</p>
        </div>
        {inventory.length === 0 ? (
          <p className="text-sm text-muted-foreground">{ar ? 'لا توجد مواضع متاحة أو أن ترحيل قاعدة البيانات لم يطبق بعد.' : 'Aucun emplacement disponible ou migration de base de données non appliquée.'}</p>
        ) : (
          <div className="grid md:grid-cols-2 gap-3">
            {inventory.map((slot) => {
              const busy = busyId === slot.id;
              return (
                <div key={slot.id} className="rounded-lg border p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{slot.page} / {slot.slot}</p>
                    <p className="text-xs text-muted-foreground">{ar ? 'حاسوب:' : 'Desktop :'} {(slot.desktop_sizes || []).join(', ') || '—'}</p>
                    <p className="text-xs text-muted-foreground">{ar ? 'هاتف:' : 'Mobile :'} {(slot.mobile_sizes || []).join(', ') || '—'}</p>
                    <p className="text-xs mt-1">{slot.is_active ? (ar ? 'الموضع نشط' : 'Emplacement actif') : (ar ? 'الموضع غير نشط' : 'Emplacement inactif')} · {slot.sales_enabled ? (ar ? 'مفعل للبيع' : 'Commercialisé') : (ar ? 'غير معروض للبيع' : 'Non commercialisé')}</p>
                  </div>
                  <Button size="sm" variant={slot.sales_enabled ? 'outline' : 'default'} disabled={!schemaReady || busy || (!slot.sales_enabled && (!slot.is_active || !slot.desktop_sizes?.length || !slot.mobile_sizes?.length))} onClick={() => void toggleInventorySales(slot)}>
                    {busy ? (ar ? 'جارٍ الحفظ...' : 'Enregistrement...') : slot.sales_enabled ? (ar ? 'إيقاف البيع' : 'Désactiver') : (ar ? 'التحقق والتفعيل' : 'Vérifier et activer')}
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {schemaError && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 flex gap-3">
          <ShieldAlert className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">{ar ? 'سير العمل التجاري غير جاهز بعد' : 'Workflow commercial non configuré'}</p>
            <p className="text-sm text-muted-foreground">{ar ? 'حقول الموافقات والتوثيق غير متاحة في قاعدة البيانات الحالية أو أن صلاحيات القراءة غير كافية. لم يتم تنفيذ أي تغيير. يجب مراجعة ترحيل SQL وسياسات RLS قبل تفعيل هذه اللوحة.' : 'Les colonnes d’approbation ne sont pas disponibles ou les droits de lecture sont insuffisants. Aucune modification n’a été effectuée. Vérifiez la migration SQL et les politiques RLS avant activation.'}</p>
          </div>
        </div>
      )}

      {loading ? (
        <p className="py-10 text-center text-muted-foreground">{ar ? 'جارٍ تحميل الحملات...' : 'Chargement des campagnes...'}</p>
      ) : campaigns.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">
          <Clock3 className="h-8 w-8 mx-auto mb-3" />
          {ar ? 'لا توجد حملات تجارية مسجلة حالياً.' : 'Aucune campagne commerciale pour le moment.'}
        </div>
      ) : (
        <div className="space-y-4">
          {campaigns.map((campaign) => {
            const campaignBookings = bookingByCampaign.get(campaign.id) || [];
            const booking = campaignBookings[0];
            const creativeApproved = Boolean(campaign.creative_approved_at && campaign.creative_approved_by);
            const paymentVerified = campaign.payment_status === 'verified' && Boolean(campaign.payment_verified_at && campaign.payment_verified_by);
            const bookingApproved = Boolean(booking && booking.status === 'confirmed' && booking.approved_at && booking.approved_by);
            const published = campaign.status === 'active' && Boolean(campaign.approved_at && campaign.approved_by);
            const busy = busyId === campaign.id;

            return (
              <article key={campaign.id} className="rounded-xl border bg-card p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex gap-3 min-w-0 flex-1">
                    {campaign.banner_desktop_url && <img src={campaign.banner_desktop_url} alt="" className="h-20 w-32 rounded-md object-cover border" />}
                    <div className="min-w-0 space-y-1">
                      <h3 className="font-semibold truncate">{campaign.title}</h3>
                      <p className="text-xs text-muted-foreground">{campaign.slot} · {date(campaign.start_date)} – {date(campaign.end_date)}</p>
                      <p className="text-xs text-muted-foreground">{ar ? 'حالة الحملة:' : 'Statut :'} {status(campaign.status)} · {ar ? 'الدفع:' : 'Paiement :'} {status(campaign.payment_status)}</p>
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span>{ar ? 'السعر الثابت (MAD):' : 'Tarif fixe (MAD) :'}</span>
                        <Input className="h-8 w-28" type="number" min="0.01" step="0.01" value={priceDrafts[campaign.id] ?? ''} disabled={!['pending_review', 'approved'].includes(campaign.status || '') || busy} onChange={(event) => setPriceDrafts((current) => ({ ...current, [campaign.id]: event.target.value }))} />
                        {Number(priceDrafts[campaign.id]) !== Number(campaign.fixed_total) && <Button size="sm" variant="outline" disabled={busy || !['pending_review', 'approved'].includes(campaign.status || '')} onClick={() => void savePrice(campaign)}>{ar ? 'حفظ السعر' : 'Enregistrer le tarif'}</Button>}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {campaign.payment_proof_url && proofLinks[campaign.id] && <a href={proofLinks[campaign.id]} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm underline"><ExternalLink className="h-3.5 w-3.5" />{ar ? 'إثبات التحويل' : 'Preuve de paiement'}</a>}
                    {campaign.target_url && <a href={campaign.target_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm underline"><ExternalLink className="h-3.5 w-3.5" />{ar ? 'رابط الوجهة' : 'Destination'}</a>}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="rounded-lg bg-muted/50 p-3"><p className="text-muted-foreground">{ar ? 'التصميم' : 'Création'}</p><p className="font-medium mt-1">{creativeApproved ? (ar ? 'مقبول' : 'Validée') : (ar ? 'بانتظار المراجعة' : 'En attente')}</p></div>
                  <div className="rounded-lg bg-muted/50 p-3"><p className="text-muted-foreground">{ar ? 'الحجز' : 'Réservation'}</p><p className="font-medium mt-1">{bookingApproved ? (ar ? 'مقبول' : 'Validée') : (ar ? 'بانتظار الموافقة' : 'En attente')}</p></div>
                  <div className="rounded-lg bg-muted/50 p-3"><p className="text-muted-foreground">{ar ? 'التحويل' : 'Paiement'}</p><p className="font-medium mt-1">{paymentVerified ? (ar ? 'تم التحقق' : 'Vérifié') : (ar ? 'غير متحقق' : 'Non vérifié')}</p></div>
                  <div className="rounded-lg bg-muted/50 p-3"><p className="text-muted-foreground">{ar ? 'النشر' : 'Publication'}</p><p className="font-medium mt-1">{published ? (ar ? 'موافق عليه' : 'Approuvée') : (ar ? 'غير منشور' : 'Non publiée')}</p></div>
                </div>

                {campaignBookings.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                    <span>{ar ? 'الحجز:' : 'Réservation :'} {item.page} / {item.slot} · {date(item.start_date)} – {date(item.end_date)} · {status(item.status)}</span>
                    {!(item.status === 'confirmed' && item.approved_at && item.approved_by) && <Button size="sm" variant="outline" disabled={!schemaReady || busy || Boolean(item.hold_expires_at && Date.parse(item.hold_expires_at) <= Date.now())} onClick={() => void approveBooking(item)}>{ar ? 'الموافقة على الحجز' : 'Approuver la réservation'}</Button>}
                  </div>
                ))}

                <div className="flex flex-wrap gap-2 border-t pt-3">
                  {!creativeApproved && <Button size="sm" variant="outline" disabled={!schemaReady || busy} onClick={() => void runAction(campaign, 'creative')}><CheckCircle2 className="h-4 w-4 me-1" />{ar ? 'قبول التصميم' : 'Valider la création'}</Button>}
                  {!paymentVerified && <Button size="sm" variant="outline" disabled={!schemaReady || busy || !campaign.payment_proof_url || !proofLinks[campaign.id]} onClick={() => void runAction(campaign, 'payment')}><CheckCircle2 className="h-4 w-4 me-1" />{ar ? 'تأكيد التحويل' : 'Vérifier le paiement'}</Button>}
                  {!published && <Button size="sm" disabled={!schemaReady || busy || !creativeApproved || !paymentVerified || !bookingApproved} onClick={() => void runAction(campaign, 'publish')}><CheckCircle2 className="h-4 w-4 me-1" />{ar ? 'الموافقة النهائية والنشر' : 'Approuver et publier'}</Button>}
                  {busy && <span className="text-xs text-muted-foreground self-center">{ar ? 'جارٍ الحفظ...' : 'Enregistrement...'}</span>}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
