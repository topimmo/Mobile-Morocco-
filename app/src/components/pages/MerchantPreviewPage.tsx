import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, Clock3, PackageSearch, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { supabase } from '@/lib/supabase/client';
import { useLanguage } from '@/contexts/LanguageContext';

type PreviewItem = {
  id: string;
  type: string;
  data: Record<string, unknown>;
  media: Array<{ url: string; alt: string; referenceOnly?: boolean }>;
  sourceUrl?: string;
};
type PreviewPayload = {
  merchant: { name: string; type: string; city: string | null; consentStatus?: string; contact?: string | null; sourceUrl?: string | null; profile?: Record<string, unknown> };
  items: PreviewItem[];
  notice: string;
};

const typeLabel = (type: string, ar: boolean) => {
  const labels: Record<string, string> = {
    item: ar ? 'منتج' : 'Produit',
    store: ar ? 'متجر' : 'Magasin',
    repair_shop: ar ? 'محل إصلاح' : 'Atelier',
    repair_service: ar ? 'خدمة إصلاح' : 'Service de réparation',
  };
  return labels[type] || (ar ? 'عرض' : 'Offre');
};

const valueText = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(valueText).filter(Boolean).join('، ');
  if (typeof value === 'object') return Object.entries(value as Record<string, unknown>)
    .map(([key, item]) => item === null || item === undefined ? '' : `${key}: ${valueText(item)}`)
    .filter(Boolean).join(' · ');
  return '';
};

export function MerchantPreviewPage() {
  const [params] = useSearchParams();
  const { language } = useLanguage();
  const ar = language === 'ar';
  const token = params.get('token') || '';
  useEffect(() => {
    if (token && typeof window !== 'undefined') {
      window.history.replaceState(window.history.state, '', '/merchant-preview');
    }
  }, [token]);
  const [payload, setPayload] = useState<PreviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [expired, setExpired] = useState(false);
  const [consentSaving, setConsentSaving] = useState(false);
  const [ownerEmail, setOwnerEmail] = useState('');
  const [invitationStatus, setInvitationStatus] = useState<'sent' | 'error' | null>(null);
  const [consentResult, setConsentResult] = useState<'granted' | 'declined' | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!token) { setExpired(true); setLoading(false); return; }
      const { data, error } = await supabase.functions.invoke('merchant-preview', { body: { token } });
      if (!active) return;
      if (error || !data?.merchant) {
        setExpired(true);
      } else {
        setPayload(data as PreviewPayload);
        if (data.merchant?.consentStatus === 'granted') setConsentResult('granted');
      }
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [token]);

  const profile = payload?.merchant.profile || {};
  const profileFields = [
    { key: ar ? 'description_ar' : 'description_fr', fallback: ar ? 'description_fr' : 'description_ar', label: ar ? 'نبذة عن المحل' : 'Présentation' },
    { key: ar ? 'address_ar' : 'address_fr', fallback: ar ? 'address_fr' : 'address_ar', label: ar ? 'العنوان' : 'Adresse' },
    { key: 'phone', fallback: '', label: ar ? 'الهاتف' : 'Téléphone' },
    { key: 'whatsapp', fallback: '', label: 'WhatsApp' },
    { key: 'website', fallback: '', label: ar ? 'الموقع الإلكتروني' : 'Site web' },
    { key: 'working_hours', fallback: '', label: ar ? 'ساعات العمل' : 'Horaires' },
    { key: 'working_days', fallback: '', label: ar ? 'أيام العمل' : 'Jours ouvrables' },
  ];

  const submitConsent = async (action: 'approve' | 'decline') => {
    if (!token || consentSaving || consentResult) return;
    if (action === 'approve' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail.trim())) {
      window.alert(ar ? 'أدخل بريداً إلكترونياً صحيحاً لاستلام دعوة إدارة المتجر.' : 'Saisissez une adresse e-mail valide pour recevoir l’invitation à gérer le magasin.');
      return;
    }
    const confirmed = window.confirm(action === 'approve'
      ? (ar ? 'هل توافق على استخدام المعلومات والصور المعروضة بعد مراجعة الإدارة؟ لن يتم النشر تلقائياً.' : 'Autorisez-vous l’utilisation des informations et images affichées après vérification par l’administration ? Rien ne sera publié automatiquement.')
      : (ar ? 'هل تؤكد رفض استخدام هذه المعلومات والصور؟' : 'Confirmez-vous le refus d’utilisation de ces informations et images ?'));
    if (!confirmed) return;
    setConsentSaving(true);
    const { data, error } = await supabase.functions.invoke('merchant-preview', { body: { token, action } });
    setConsentSaving(false);
    if (error || !data?.success) {
      setExpired(true);
      return;
    }
    setConsentResult(action === 'approve' ? 'granted' : 'declined');
    if (action === 'approve') {
      const invite = await supabase.functions.invoke('invite-merchant-owner', { body: { preview_token: token, email: ownerEmail.trim() } });
      setInvitationStatus(!invite.error && invite.data?.success ? 'sent' : 'error');
      const refreshed = await supabase.functions.invoke('merchant-preview', { body: { token, action: 'view' } });
      if (!refreshed.error && refreshed.data?.merchant) setPayload(refreshed.data as PreviewPayload);
    }
  };

  return (
    <PublicLayout>
      <SEO title={ar ? 'معاينة خاصة للمتجر | Mobile Morocco' : 'Aperçu privé du commerce | Mobile Morocco'} description={ar ? 'معاينة خاصة غير منشورة.' : 'Aperçu privé non publié.'} noindex />
      <main className="container mx-auto max-w-6xl px-4 py-8 sm:py-12" dir={ar ? 'rtl' : 'ltr'}>
        <div className="mb-7 rounded-2xl border bg-card p-5 sm:p-7">
          <div className="flex items-center gap-2 text-sm font-medium text-primary"><ShieldCheck className="h-4 w-4" />{ar ? 'معاينة خاصة قبل الإطلاق' : 'Aperçu privé avant lancement'}</div>
          <h1 className="mt-3 text-2xl font-bold sm:text-3xl">{ar ? 'هكذا سيظهر نشاطك على Mobile Morocco' : 'Voici comment votre commerce apparaîtra sur Mobile Morocco'}</h1>
          <p className="mt-2 max-w-3xl text-sm leading-7 text-muted-foreground">
            {ar ? 'هذه صفحة مراجعة خاصة أُعدّت لتتمكن من فحص المعلومات وطريقة عرضها. لم يتم نشرها للعامة، ولن تُنشر دون موافقتك.' : 'Cette page privée vous permet de vérifier les informations et leur présentation. Rien n’est publié au public sans votre accord.'}
          </p>
        </div>

        {loading ? (
          <div className="rounded-xl border bg-card p-12 text-center text-muted-foreground"><Clock3 className="mx-auto mb-3 h-6 w-6 animate-pulse" />{ar ? 'جارٍ تحميل المعاينة...' : 'Chargement de l’aperçu...'}</div>
        ) : expired || !payload ? (
          <div className="rounded-xl border bg-card p-10 text-center">
            <AlertCircle className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
            <h2 className="text-lg font-semibold">{ar ? 'رابط المعاينة غير صالح أو انتهت صلاحيته' : 'Lien invalide ou expiré'}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{ar ? 'اطلب من فريق Mobile Morocco إرسال رابط جديد.' : 'Demandez à l’équipe Mobile Morocco de vous envoyer un nouveau lien.'}</p>
          </div>
        ) : (
          <>
            <section className="mb-6 rounded-xl border bg-card p-5">
              <p className="text-xs text-muted-foreground">{ar ? 'النشاط المعروض' : 'Commerce présenté'}</p>
              <h2 className="mt-1 text-xl font-bold">{payload.merchant.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{typeLabel(payload.merchant.type, ar)}{payload.merchant.city ? ` · ${payload.merchant.city}` : ''}</p>
              {payload.merchant.profile && Object.keys(payload.merchant.profile).length > 0 && (
                <div className="mt-4 grid grid-cols-1 gap-3 border-t pt-4 sm:grid-cols-2">
                  {profileFields.map(({ key, fallback, label }) => {
                    const value = profile[key] || (fallback ? profile[fallback] : null);
                    if (!value) return null;
                    const display = valueText(value);
                    return <div key={key} className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">{label}</p>{key === 'website' ? <a href={display} target="_blank" rel="noreferrer" className="mt-1 block break-all text-sm text-primary underline">{display}</a> : <p className="mt-1 whitespace-pre-wrap break-words text-sm font-medium">{display}</p>}</div>;
                  })}
                </div>
              )}
              {payload.merchant.sourceUrl && <a href={payload.merchant.sourceUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs text-primary underline">{ar ? 'المصدر الرسمي للمحل' : 'Source officiel du commerce'}</a>}
            </section>

            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold">{ar ? 'المنتجات والخدمات في المعاينة' : 'Produits et services en aperçu'}</h2>
              <span className="rounded-full bg-muted px-3 py-1 text-xs">{payload.items.length} {ar ? 'عنصر' : 'élément(s)'}</span>
            </div>

            {payload.items.length === 0 ? (
              <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground"><PackageSearch className="mx-auto mb-3 h-7 w-7" />{ar ? 'لا توجد منتجات أو صور مرتبطة بهذا المحل في قاعدة البيانات حتى الآن. بيانات المحل أعلاه مأخوذة من سجل الدليل المتاح. يمكنك الموافقة على إنشاء حساب الإدارة، ثم إضافة منتجاتك وصورك وأسعارك بنفسك. سيظل المتجر غير منشور حتى تراجعه وتؤكد جاهزيته.' : 'Aucun produit ni photo n’est encore associé à ce commerce dans notre base. Les informations ci-dessus proviennent de la fiche annuaire disponible. Vous pouvez autoriser la création de votre espace de gestion, puis ajouter vos produits, photos et prix. La boutique restera non publiée jusqu’à votre validation.'}</div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {payload.items.map(item => {
                  const data = item.data;
                  const title = valueText(data.title || data.name) || (ar ? 'عنصر بدون عنوان' : 'Élément sans titre');
                  const price = valueText(data.price);
                  const currency = valueText(data.currency) || 'MAD';
                  const description = valueText(data.description_ar || data.description || data.description_fr);
                  const specs = data.specifications && typeof data.specifications === 'object' ? data.specifications : null;
                  return (
                    <article key={item.id} className="overflow-hidden rounded-xl border bg-card">
                      {item.media[0] ? <div><img src={item.media[0].url} alt={item.media[0].alt} loading="lazy" referrerPolicy="no-referrer" className="aspect-[4/3] w-full object-cover" />{item.media[0].referenceOnly && <p className="bg-amber-50 px-3 py-2 text-xs text-amber-900">{ar ? 'صورة مرجعية من المصدر للمراجعة الخاصة فقط؛ لا تُنشر قبل إذن صاحب الحقوق.' : 'Image de référence réservée à cet aperçu privé ; publication interdite sans autorisation.'}</p>}</div> : <div className="flex aspect-[4/3] items-center justify-center bg-muted text-sm text-muted-foreground">{ar ? 'الصورة غير متاحة للمعاينة' : 'Image non disponible'}</div>}
                      <div className="space-y-2 p-4">
                        <span className="text-xs text-primary">{typeLabel(item.type, ar)}</span>
                        <h3 className="font-semibold">{title}</h3>
                        {price && <p className="text-lg font-bold">{price} {currency}</p>}
                        {description && <p className="line-clamp-3 text-sm leading-6 text-muted-foreground">{description}</p>}
                        {data.availability && <p className="text-xs text-muted-foreground">{valueText(data.availability)}</p>}
                        {data.price_on_request === true && <p className="text-sm font-medium">{ar ? 'السعر عند الطلب' : 'Prix sur demande'}</p>}
                        {data.estimated_duration && <p className="text-xs text-muted-foreground">{ar ? 'المدة التقديرية: ' : 'Durée estimée : '}{valueText(data.estimated_duration)}</p>}
                        <dl className="grid grid-cols-2 gap-2 text-xs">
                          {(['brand','model','condition','city','storage','ram','battery','processor','screen','graphics','device_types'] as const).map(key => data[key] ? <div key={key} className="rounded-md bg-muted/50 p-2"><dt className="text-muted-foreground">{key}</dt><dd className="mt-1 font-medium">{valueText(data[key])}</dd></div> : null)}
                        </dl>
                        {specs && <p className="text-xs leading-5 text-muted-foreground">{valueText(specs)}</p>}
                        {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="inline-block text-xs text-primary underline">{ar ? 'فتح المصدر الأصلي للتحقق' : 'Voir la source originale'}</a>}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <div className="mt-8 rounded-xl border border-primary/20 bg-primary/5 p-5 text-sm leading-7">
              <p className="font-semibold">{ar ? 'ماذا نحتاج منك؟' : 'Que devez-vous faire ?'}</p>
              <p className="mt-1">{ar ? 'راجع الاسم والصور والأسعار والمواصفات ووسائل التواصل. يمكنك الموافقة على استخدام ما يظهر هنا بعد مراجعة الإدارة النهائية، أو رفض المشاركة. الموافقة لا تعني النشر التلقائي.' : 'Vérifiez le nom, les photos, les prix, les caractéristiques et les coordonnées. Vous pouvez autoriser leur utilisation après vérification finale par l’administration, ou refuser. Votre accord ne déclenche aucune publication automatique.'}</p>
              <p className="mt-2 text-xs text-muted-foreground">{payload.notice}</p>
              {consentResult === 'granted' ? (
                <div className="mt-4 space-y-2 rounded-lg bg-background p-3">
                  <p className="font-medium text-green-700">{ar ? 'تم تسجيل موافقتك.' : 'Votre accord est enregistré.'}</p>
                  {invitationStatus === 'sent' ? <p className="text-sm font-medium">{ar ? 'تم إنشاء متجرك وربط الدعوة بحسابك. أرسلنا إلى بريدك رابط تفعيل الحساب. افتح الرسالة وأكمل التسجيل، ثم ادخل إلى لوحة الإدارة لإضافة منتجاتك وصورك وأسعارك وتعديل بيانات المتجر. أي منتجات مستوردة ستظهر كمسودات للمراجعة، ولن يُنشر شيء دون تأكيدك.' : 'Votre boutique a été créée et l’invitation est liée à votre compte. Le lien d’activation a été envoyé par e-mail. Terminez l’inscription, puis ouvrez le tableau de bord pour ajouter vos produits, photos et prix et modifier votre boutique. Les produits importés restent des brouillons ; rien ne sera publié sans votre validation.'} <a className="font-semibold text-primary underline" href="/dashboard">{ar ? 'فتح لوحة الإدارة' : 'Ouvrir le tableau de bord'}</a></p> : <div className="space-y-2"><p className="text-sm text-muted-foreground">{invitationStatus === 'error' ? (ar ? 'تعذر إرسال الدعوة. تحقق من البريد وحاول مجدداً.' : 'L’invitation n’a pas abouti. Vérifiez l’adresse et réessayez.') : (ar ? 'الموافقة مسجلة بالفعل. أدخل بريد إدارة المحل لإرسال دعوة ربط الحساب.' : 'Le consentement est déjà enregistré. Saisissez l’adresse e-mail du responsable pour envoyer l’invitation de gestion.')}</p><input type="email" value={ownerEmail} onChange={event => setOwnerEmail(event.target.value)} placeholder="name@example.com" className="h-10 w-full rounded-lg border bg-background px-3" /><button type="button" disabled={consentSaving || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail.trim())} onClick={() => { void (async () => { setConsentSaving(true); const retry = await supabase.functions.invoke('invite-merchant-owner', { body: { preview_token: token, email: ownerEmail.trim() } }); setInvitationStatus(!retry.error && retry.data?.success ? 'sent' : 'error'); setConsentSaving(false); })(); }} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">{ar ? (invitationStatus === 'error' ? 'إعادة إرسال دعوة الإدارة' : 'إرسال دعوة الإدارة') : (invitationStatus === 'error' ? 'Renvoyer l’invitation' : 'Envoyer l’invitation')}</button></div>}
                </div>
              ) : consentResult === 'declined' ? (
                <p className="mt-4 rounded-lg bg-background p-3 font-medium">{ar ? 'تم تسجيل رفضك وإلغاء رابط المعاينة.' : 'Votre refus est enregistré et le lien d’aperçu est révoqué.'}</p>
              ) : (
                <div className="mt-4 space-y-3">
                  <label className="block space-y-1 text-sm"><span className="font-medium">{ar ? 'بريدك الإلكتروني لاستلام دعوة إدارة المتجر' : 'Votre e-mail pour recevoir l’invitation de gestion'}</span><input type="email" required value={ownerEmail} onChange={event => setOwnerEmail(event.target.value)} placeholder="name@example.com" className="h-11 w-full rounded-lg border bg-background px-3" /></label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                  <button type="button" disabled={consentSaving} onClick={() => void submitConsent('approve')} className="rounded-lg bg-primary px-4 py-3 font-semibold text-primary-foreground disabled:opacity-60">{consentSaving ? (ar ? 'جارٍ التسجيل...' : 'Enregistrement...') : (ar ? 'أوافق على الاستخدام بعد المراجعة' : 'J’autorise après vérification')}</button>
                  <button type="button" disabled={consentSaving} onClick={() => void submitConsent('decline')} className="rounded-lg border px-4 py-3 font-semibold disabled:opacity-60">{ar ? 'أرفض المشاركة' : 'Je refuse'}</button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </PublicLayout>
  );
}
