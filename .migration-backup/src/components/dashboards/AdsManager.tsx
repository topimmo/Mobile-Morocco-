import { useCallback, useEffect, useState } from 'react';
import { ImagePlus, RefreshCw, Upload, Megaphone } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/use-toast';

interface Props { language: 'ar' | 'fr' }
type Inventory = {
  id: string;
  page: string;
  slot: string;
  desktop_sizes: string[];
  mobile_sizes: string[];
  price_per_day: number;
  currency: string;
  is_exclusive: boolean;
  capacity: number;
  min_duration_days: number;
  max_duration_days: number;
};
type Campaign = {
  id: string;
  title: string;
  description: string | null;
  target_url: string;
  slot: string;
  start_date: string;
  end_date: string;
  status: string;
  payment_status: string;
  payment_proof_url: string | null;
  created_at: string;
  booking?: { status: string; price_snapshot: number; currency: string }[] | { status: string; price_snapshot: number; currency: string } | null;
  impressions?: number;
  clicks?: number;
};

const todayInMorocco = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const value = (type: string) => parts.find(part => part.type === type)?.value || '';
  return `${value('year')}-${value('month')}-${value('day')}`;
};

const statusText = (value: string, ar: boolean) => {
  const labels: Record<string, [string, string]> = {
    draft: ['مسودة', 'Brouillon'],
    submitted: ['مرسلة', 'Soumise'],
    pending_review: ['قيد المراجعة', 'En révision'],
    approved: ['موافق عليها', 'Approuvée'],
    active: ['نشطة', 'Active'],
    rejected: ['مرفوضة', 'Rejetée'],
    paused: ['متوقفة', 'En pause'],
    expired: ['منتهية', 'Expirée'],
    completed: ['مكتملة', 'Terminée'],
    pending: ['في انتظار تأكيد الحجز', 'Réservation en attente'],
    confirmed: ['الحجز مؤكد', 'Réservation confirmée'],
    uploaded: ['تم إرسال إثبات الأداء', 'Preuve envoyée'],
    verified: ['الأداء مؤكد', 'Paiement vérifié'],
  };
  return labels[value]?.[ar ? 0 : 1] || value;
};

export function AdsManager({ language }: Props) {
  const { user } = useAuth();
  const ar = language === 'ar';
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [inventory, setInventory] = useState<Inventory[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [creative, setCreative] = useState<File | null>(null);
  const [proofFiles, setProofFiles] = useState<Record<string, File | null>>({});
  const today = todayInMorocco();
  const [form, setForm] = useState({
    title: '',
    description: '',
    target_url: '',
    inventory_id: '',
    start_date: today,
    end_date: today,
  });

  const selectedInventory = inventory.find(item => item.id === form.inventory_id);
  const duration = form.start_date && form.end_date
    ? Math.floor((Date.parse(`${form.end_date}T00:00:00Z`) - Date.parse(`${form.start_date}T00:00:00Z`)) / 86400000) + 1
    : 0;
  const estimate = selectedInventory && duration > 0
    ? selectedInventory.price_per_day * duration
    : 0;

  const load = useCallback(async () => {
    if (!user?.id) { setCampaigns([]); setInventory([]); setLoading(false); return; }
    setLoading(true);
    const [campaignResult, inventoryResult] = await Promise.all([
      supabase.from('ad_campaigns')
        .select('id,title,description,target_url,slot,start_date,end_date,status,payment_status,payment_proof_url,created_at')
        .eq('advertiser_id', user.id)
        .order('created_at', { ascending: false }),
      supabase.from('banner_slots')
        .select('id,page,slot,desktop_sizes,mobile_sizes,price_per_day,currency,is_exclusive,capacity,min_duration_days,max_duration_days')
        .eq('is_active', true)
        .eq('sales_enabled', true)
        .order('page')
        .order('slot'),
    ]);
    if (campaignResult.error) {
      console.error('Paid campaign load failed:', campaignResult.error);
      setCampaigns([]);
      toast({ title: ar ? 'تعذر تحميل الحملات' : 'Impossible de charger les campagnes', variant: 'destructive' });
    } else {
      const campaignRows = campaignResult.data || [];
      const campaignIds = campaignRows.map(row => row.id);
      const [bookingResult, eventResult] = campaignIds.length
        ? await Promise.all([
            supabase.from('ad_bookings').select('campaign_id,status,price_snapshot,currency').in('campaign_id', campaignIds),
            supabase.from('ad_events').select('campaign_id,event_type').in('campaign_id', campaignIds),
          ])
        : [{ data: [], error: null }, { data: [], error: null }];
      const bookings = bookingResult.data || [];
      const events = eventResult.data || [];
      setCampaigns(campaignRows.map(row => ({
        ...row,
        booking: bookings.filter(booking => booking.campaign_id === row.id),
        impressions: events.filter(event => event.campaign_id === row.id && event.event_type === 'impression').length,
        clicks: events.filter(event => event.campaign_id === row.id && event.event_type === 'click').length,
      })) as unknown as Campaign[]);
    }
    if (inventoryResult.error) {
      console.error('Ad inventory load failed:', inventoryResult.error);
      setInventory([]);
    } else {
      setInventory((inventoryResult.data || []) as Inventory[]);
    }
    setLoading(false);
  }, [user?.id, ar]);

  useEffect(() => { void load(); }, [load]);

  const createCampaign = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user?.id || !selectedInventory) return;
    if (!form.title.trim() || !/^https?:\/\//i.test(form.target_url) || !creative || creative.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(creative.type)) {
      toast({ title: ar ? 'أدخل العنوان والرابط وارفع صورة الإعلان' : 'Ajoutez un titre, une URL et une image', variant: 'destructive' });
      return;
    }
    if (duration < selectedInventory.min_duration_days || duration > selectedInventory.max_duration_days || form.end_date < form.start_date) {
      toast({ title: ar ? 'مدة الحجز خارج الحدود المسموحة' : 'La durée choisie n’est pas autorisée', variant: 'destructive' });
      return;
    }

    setSaving(true);
    let createdCampaignId: string | null = null;
    let uploadedCreativePath: string | null = null;
    let bookingCreated = false;
    try {
      const { data: campaign, error: createError } = await supabase.from('ad_campaigns').insert({
        advertiser_id: user.id,
        title: form.title.trim(),
        description: form.description.trim() || null,
        target_url: form.target_url.trim(),
        slot: selectedInventory.slot,
        duration_days: duration,
        start_date: form.start_date,
        end_date: form.end_date,
        status: 'draft',
        payment_status: 'pending',
      }).select('id').single();
      if (createError || !campaign) throw createError || new Error('Campaign could not be created');
      createdCampaignId = campaign.id;

      const extension = creative.name.split('.').pop()?.toLowerCase() || 'jpg';
      const creativePath = `${user.id}/${campaign.id}/${crypto.randomUUID()}.${extension}`;
      uploadedCreativePath = creativePath;
      const { error: uploadError } = await supabase.storage.from('ad-creatives').upload(creativePath, creative, {
        contentType: creative.type,
        upsert: false,
      });
      if (uploadError) throw uploadError;
      const { data: publicCreative } = supabase.storage.from('ad-creatives').getPublicUrl(creativePath);

      const { error: creativeUpdateError } = await supabase.from('ad_campaigns').update({
        banner_desktop_url: publicCreative.publicUrl,
        banner_mobile_url: publicCreative.publicUrl,
      }).eq('id', campaign.id);
      if (creativeUpdateError) throw creativeUpdateError;

      const { error: bookingError } = await supabase.from('ad_bookings').insert({
        campaign_id: campaign.id,
        page: selectedInventory.page,
        slot: selectedInventory.slot,
        start_date: form.start_date,
        end_date: form.end_date,
        status: 'pending',
      });
      if (bookingError) throw bookingError;
      bookingCreated = true;

      const { error: submitError } = await supabase.from('ad_campaigns').update({
        status: 'submitted',
      }).eq('id', campaign.id);
      if (submitError) throw submitError;

      toast({ title: ar ? 'تم إرسال الحملة للمراجعة' : 'Campagne envoyée pour validation' });
      setShowForm(false);
      setCreative(null);
      setForm({ title: '', description: '', target_url: '', inventory_id: '', start_date: today, end_date: today });
      await load();
    } catch (error: any) {
      console.error('Paid campaign creation failed:', error);
      if (createdCampaignId && !bookingCreated) {
        await supabase.from('ad_campaigns').delete().eq('id', createdCampaignId).eq('advertiser_id', user.id);
        if (uploadedCreativePath) await supabase.storage.from('ad-creatives').remove([uploadedCreativePath]);
      }
      toast({
        title: ar ? 'تعذر إنشاء الحملة' : 'Impossible de créer la campagne',
        description: error?.message || undefined,
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const submitDraft = async (campaign: Campaign) => {
    const { error } = await supabase.from('ad_campaigns').update({ status: 'submitted' }).eq('id', campaign.id).eq('advertiser_id', user?.id || '');
    if (error) {
      toast({ title: ar ? 'تعذر إرسال الحملة' : 'Impossible de soumettre la campagne', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: ar ? 'تم إرسال الحملة للمراجعة' : 'Campagne soumise pour validation' });
    await load();
  };

  const uploadPaymentProof = async (campaign: Campaign) => {
    const file = proofFiles[campaign.id];
    if (!user?.id || !file) return;
    const extension = file.name.split('.').pop()?.toLowerCase() || 'pdf';
    const path = `${user.id}/${campaign.id}/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from('ad-payment-proofs').upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
    if (uploadError) {
      toast({ title: ar ? 'تعذر رفع إثبات الأداء' : 'Échec du téléversement', description: uploadError.message, variant: 'destructive' });
      return;
    }
    const { error } = await supabase.from('ad_campaigns').update({
      payment_proof_url: path,
      payment_status: 'uploaded',
      payment_method: 'manual',
    }).eq('id', campaign.id).eq('advertiser_id', user.id);
    if (error) {
      toast({ title: ar ? 'تعذر حفظ إثبات الأداء' : 'Impossible d’enregistrer la preuve', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: ar ? 'تم إرسال إثبات الأداء للإدارة' : 'Preuve envoyée à l’administration' });
    setProofFiles(current => ({ ...current, [campaign.id]: null }));
    await load();
  };

  return (
    <section className="space-y-5" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className={`text-xl font-semibold ${ar ? 'font-tajawal' : ''}`}>{ar ? 'الحملات الممولة' : 'Campagnes sponsorisées'}</h2>
          <p className="text-sm text-muted-foreground">{ar ? 'احجز مساحة موجودة، أرسل التصميم، ثم أرفق إثبات الأداء اليدوي.' : 'Réservez un emplacement existant, envoyez votre création puis ajoutez la preuve du paiement manuel.'}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={() => void load()} disabled={loading}><RefreshCw className="h-4 w-4" /></Button>
          <Button onClick={() => setShowForm(value => !value)} disabled={inventory.length === 0}><ImagePlus className="h-4 w-4 mr-2" />{ar ? 'حملة جديدة' : 'Nouvelle campagne'}</Button>
        </div>
      </div>

      {inventory.length === 0 && !loading && (
        <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          {ar ? 'لا توجد مساحات متاحة للبيع حالياً. ستظهر هنا بعد أن تفعّل الإدارة المساحات الموجودة وتحدد أسعارها.' : 'Aucun emplacement n’est actuellement ouvert à la vente. Ils apparaîtront ici lorsque l’administration aura activé les emplacements existants et défini leurs tarifs.'}
        </div>
      )}

      {showForm && (
        <form onSubmit={createCampaign} className="rounded-xl border border-border p-5 space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2"><Label>{ar ? 'عنوان الحملة' : 'Titre de la campagne'}</Label><Input required maxLength={100} value={form.title} onChange={e => setForm(v => ({ ...v, title: e.target.value }))} /></div>
            <div className="space-y-2"><Label>{ar ? 'رابط الوجهة' : 'URL de destination'}</Label><Input required type="url" placeholder="https://" value={form.target_url} onChange={e => setForm(v => ({ ...v, target_url: e.target.value }))} /></div>
            <div className="space-y-2 md:col-span-2"><Label>{ar ? 'وصف مختصر (اختياري)' : 'Description (facultative)'}</Label><Input maxLength={300} value={form.description} onChange={e => setForm(v => ({ ...v, description: e.target.value }))} /></div>
            <div className="space-y-2 md:col-span-2">
              <Label>{ar ? 'المساحة الإعلانية' : 'Emplacement publicitaire'}</Label>
              <select required className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm" value={form.inventory_id} onChange={e => setForm(v => ({ ...v, inventory_id: e.target.value }))}>
                <option value="">{ar ? 'اختر مساحة متاحة' : 'Choisir un emplacement'}</option>
                {inventory.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.page} / {item.slot} — {item.price_per_day} {item.currency}/{ar ? 'اليوم' : 'jour'} — {item.is_exclusive ? (ar ? 'حصرية' : 'Exclusif') : (ar ? `مشتركة (سعة ${item.capacity})` : `Partagé (capacité ${item.capacity})`)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2"><Label>{ar ? 'تاريخ البداية' : 'Date de début'}</Label><Input type="date" required min={today} value={form.start_date} onChange={e => setForm(v => ({ ...v, start_date: e.target.value, end_date: e.target.value > v.end_date ? e.target.value : v.end_date }))} /></div>
            <div className="space-y-2"><Label>{ar ? 'تاريخ النهاية' : 'Date de fin'}</Label><Input type="date" required min={form.start_date} value={form.end_date} onChange={e => setForm(v => ({ ...v, end_date: e.target.value }))} /></div>
            <div className="space-y-2 md:col-span-2">
              <Label>{ar ? 'صورة الإعلان (JPG / PNG / WebP، حتى 5MB)' : 'Image publicitaire (JPG / PNG / WebP, 5 Mo max)'}</Label>
              <Input type="file" accept="image/jpeg,image/png,image/webp" required onChange={e => setCreative(e.target.files?.[0] || null)} />
            </div>
          </div>
          {selectedInventory && (
            <div className="rounded-lg bg-muted/50 p-3 text-sm">
              <div className="flex justify-between"><span>{ar ? 'المدة' : 'Durée'}</span><strong>{duration} {ar ? 'يوم' : 'jours'}</strong></div>
              <div className="flex justify-between"><span>{ar ? 'السعر الثابت التقديري' : 'Prix fixe estimé'}</span><strong>{estimate.toLocaleString()} {selectedInventory.currency}</strong></div>
              <p className="text-xs text-muted-foreground mt-2">{ar ? 'يتم اعتماد السعر النهائي من قاعدة البيانات عند إنشاء الحجز. لا تُحتسب المشاهدات أو النقرات للفوترة.' : 'Le prix final est calculé côté base de données lors de la réservation. Les impressions et clics ne sont pas facturés.'}</p>
            </div>
          )}
          <div className="flex gap-2">
            <Button type="submit" disabled={saving || !selectedInventory || !creative}>{saving ? (ar ? 'جارٍ الإنشاء...' : 'Création...') : (ar ? 'إنشاء وإرسال للمراجعة' : 'Créer et soumettre')}</Button>
            <Button type="button" variant="outline" onClick={() => setShowForm(false)}>{ar ? 'إلغاء' : 'Annuler'}</Button>
          </div>
        </form>
      )}

      {loading ? <p className="py-8 text-center text-muted-foreground">{ar ? 'جارٍ التحميل...' : 'Chargement...'}</p>
        : campaigns.length === 0 ? <div className="rounded-xl border border-border p-10 text-center"><Megaphone className="h-9 w-9 mx-auto mb-3 text-muted-foreground" /><p>{ar ? 'لا توجد حملات بعد.' : 'Aucune campagne pour le moment.'}</p></div>
        : <div className="grid md:grid-cols-2 gap-4">
          {campaigns.map(campaign => {
            const booking = Array.isArray(campaign.booking) ? campaign.booking[0] : campaign.booking;
            return (
            <article key={campaign.id} className="rounded-xl border border-border p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><h3 className="font-semibold truncate">{campaign.title}</h3><p className="text-xs text-muted-foreground">{campaign.slot} · {campaign.start_date} → {campaign.end_date}</p></div>
                <span className="text-xs rounded-full bg-muted px-2 py-1">{statusText(campaign.status, ar)}</span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><p className="text-muted-foreground">{ar ? 'المبلغ' : 'Montant'}</p><strong>{Number(booking?.price_snapshot || 0).toLocaleString()} {booking?.currency || 'MAD'}</strong></div>
                <div><p className="text-muted-foreground">{ar ? 'الأداء' : 'Paiement'}</p><strong>{statusText(campaign.payment_status, ar)}</strong></div>
              </div>
              {booking?.status && <p className="text-xs text-muted-foreground">{statusText(booking.status, ar)}</p>}
              <p className="text-xs text-muted-foreground">{ar ? 'المشاهدات' : 'Impressions'}: {campaign.impressions || 0} · {ar ? 'النقرات' : 'Clics'}: {campaign.clicks || 0} · {ar ? 'إحصاءات تقريبية وغير مفوترة' : 'Statistiques indicatives, non facturées'}</p>
              {campaign.status === 'draft' && booking?.status === 'pending' && <Button size="sm" variant="outline" onClick={() => void submitDraft(campaign)}>{ar ? 'إرسال الحملة للمراجعة' : 'Soumettre la campagne'}</Button>}
              {campaign.payment_status !== 'verified' && campaign.status !== 'rejected' && (
                <div className="space-y-2 border-t border-border pt-3">
                  <Label>{ar ? 'إرسال إثبات الأداء اليدوي' : 'Envoyer la preuve du paiement manuel'}</Label>
                  <Input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setProofFiles(current => ({ ...current, [campaign.id]: e.target.files?.[0] || null }))} />
                  <Button size="sm" variant="outline" disabled={!proofFiles[campaign.id]} onClick={() => void uploadPaymentProof(campaign)}><Upload className="h-4 w-4 mr-2" />{ar ? 'إرسال الإثبات' : 'Envoyer la preuve'}</Button>
                </div>
              )}
            </article>
          );})}
        </div>}
    </section>
  );
}
