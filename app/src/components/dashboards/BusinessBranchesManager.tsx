import { useCallback, useEffect, useState } from 'react';
import { Building2, Plus, Trash2, RefreshCw } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getStoreByUserId } from '@/lib/supabase/stores';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/use-toast';

type BranchRow = { id: string; name_ar: string; name_fr: string; address_ar: string | null; address_fr: string | null; phone: string | null; is_active: boolean };
interface Props { language: 'ar' | 'fr' }

export function BusinessBranchesManager({ language }: Props) {
 const { user } = useAuth();
 const ar = language === 'ar';
 const db = supabase as any;
 const [storeId,setStoreId] = useState<string | null>(null);
 const [branches,setBranches] = useState<BranchRow[]>([]);
 const [maxBranches,setMaxBranches] = useState(0);
 const [canManage,setCanManage] = useState(false);
 const [loading,setLoading] = useState(true);
 const [saving,setSaving] = useState(false);
 const [nameAr,setNameAr] = useState('');
 const [nameFr,setNameFr] = useState('');
 const [addressAr,setAddressAr] = useState('');
 const [addressFr,setAddressFr] = useState('');
 const [phone,setPhone] = useState('');

 const load = useCallback(async () => {
  if (!user?.id) { setLoading(false); return; }
  setLoading(true);
  try {
   const store = await getStoreByUserId(user.id);
   if (!store) { setStoreId(null); setBranches([]); setMaxBranches(0); setCanManage(false); return; }
   setStoreId(store.id);
   setMaxBranches(0);
   setCanManage(false);
   const now = new Date().toISOString();
   const { data: sub, error: subError } = await db.from('subscriptions').select('plan_id').eq('user_id',user.id).eq('status','active').or(`end_date.is.null,end_date.gt.${now}`).order('start_date',{ascending:false}).limit(1).maybeSingle();
   if (subError) throw subError;
   const planId = sub?.plan_id || 'free';
   const { data: plan, error: planError } = await db.from('subscription_plans').select('max_branches').eq('id',planId).eq('is_active',true).maybeSingle();
   if (planError) throw planError;
   const branchLimit = Number(plan?.max_branches || 0);
   setMaxBranches(branchLimit);
   setCanManage(branchLimit > 0);
   const { data,error } = await db.from('store_branches').select('id,name_ar,name_fr,address_ar,address_fr,phone,is_active').eq('store_id',store.id).order('created_at',{ascending:true});
   if (error) throw error;
   setBranches((data || []) as BranchRow[]);
  } catch (error) {
   console.error('Unable to load business branches:',error);
   toast({ title: ar ? 'تعذر تحميل الفروع.' : 'Impossible de charger les agences.', variant:'destructive' });
  } finally { setLoading(false); }
 },[user?.id,ar]);

 useEffect(()=>{ void load(); },[load]);

 const createBranch = async () => {
  if (!canManage || !storeId || !nameAr.trim() || !nameFr.trim()) {
   toast({ title: ar ? 'أدخل اسم الفرع أولاً.' : 'Saisissez le nom de l’agence.', variant:'destructive' });
   return;
  }
  if (branches.length >= maxBranches) {
   toast({ title: ar ? 'وصلت إلى الحد الأقصى لفروع باقتك.' : 'Vous avez atteint la limite de votre formule.', variant:'destructive' });
   return;
  }
  setSaving(true);
  const payload = {
   store_id:storeId,
   name_ar:nameAr.trim(),
   name_fr:nameFr.trim(),
   address_ar:addressAr.trim() || null,
   address_fr:addressFr.trim() || null,
   phone:phone.trim() || null,
  };
  const { error } = await db.from('store_branches').insert(payload);
  setSaving(false);
  if (error) {
   toast({ title: error.code === '23514' ? (ar ? 'تم بلوغ الحد المسموح به للفروع.' : 'Limite d’agences atteinte.') : (ar ? 'تعذر إنشاء الفرع. تأكد من اشتراك Business.' : 'Création impossible. Vérifiez votre abonnement Business.'), variant:'destructive' });
   return;
  }
  setNameAr(''); setNameFr(''); setAddressAr(''); setAddressFr(''); setPhone('');
  toast({ title: ar ? 'تم إنشاء الفرع.' : 'Agence créée.' });
  await load();
 };

 const removeBranch = async (id:string) => {
  if (!canManage) return;
  const { error } = await db.from('store_branches').delete().eq('id',id);
  if (error) {
   toast({ title: ar ? 'تعذر حذف الفرع.' : 'Impossible de supprimer cette agence.', variant:'destructive' });
   return;
  }
  setBranches(current=>current.filter(branch=>branch.id!==id));
 };

 return (
  <section className="glass-card rounded-xl p-5 space-y-4">
   <div className="flex items-center justify-between gap-3">
    <div className="flex items-center gap-2"><Building2 className="h-5 w-5 text-primary"/><div>
     <h2 className={`font-semibold ${ar?'font-tajawal':''}`}>{ar?'فروع الشركة':'Agences de l’entreprise'}</h2>
     <p className="text-xs text-muted-foreground">{ar?'إدارة فروع نشاطك التجاري ضمن باقة Business.':'Gérez les agences de votre entreprise avec la formule Business.'}</p>
    </div></div>
    <Button variant="outline" size="icon" onClick={()=>void load()} disabled={loading} aria-label={ar?'تحديث':'Actualiser'}><RefreshCw className="h-4 w-4"/></Button>
   </div>
   {loading ? <p className="text-sm text-muted-foreground">{ar?'جارٍ التحميل...':'Chargement...'}</p> :
    !storeId ? <p className="text-sm text-muted-foreground">{ar?'أنشئ ملف المتجر أولاً.':'Créez d’abord votre profil boutique.'}</p> :
    <>
     <div className="text-sm text-muted-foreground">{branches.length} / {maxBranches} {ar?'فروع':'agences'}</div>
     {!canManage && <p className="text-sm text-muted-foreground">{ar?'إضافة الفروع متاحة مع اشتراك Business الفعّال.':'L’ajout d’agences nécessite un abonnement Business actif.'}</p>}
     {canManage && <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <Input value={nameAr} onChange={e=>setNameAr(e.target.value)} placeholder="اسم الفرع بالعربية"/>
      <Input value={nameFr} onChange={e=>setNameFr(e.target.value)} placeholder="Nom de l’agence en français"/>
      <Input value={addressAr} onChange={e=>setAddressAr(e.target.value)} placeholder="العنوان بالعربية"/>
      <Input value={addressFr} onChange={e=>setAddressFr(e.target.value)} placeholder="Adresse en français"/>
      <Input value={phone} onChange={e=>setPhone(e.target.value)} placeholder={ar?'الهاتف':'Téléphone'}/>
      <Button onClick={()=>void createBranch()} disabled={saving || branches.length>=maxBranches}><Plus className="h-4 w-4 me-1"/>{saving?(ar?'جارٍ الحفظ...':'Enregistrement...'):(ar?'إضافة فرع':'Ajouter une agence')}</Button>
     </div>}
     <div className="space-y-2">
      {branches.map(item=><div key={item.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
       <div className="min-w-0"><p className="font-medium truncate">{ar?item.name_ar:item.name_fr}</p>{(item.address_ar||item.address_fr)&&<p className="text-xs text-muted-foreground truncate">{ar?(item.address_ar||item.address_fr):(item.address_fr||item.address_ar)}</p>}{item.phone&&<p className="text-xs text-muted-foreground">{item.phone}</p>}</div>
       {canManage && <Button size="icon" variant="ghost" onClick={()=>void removeBranch(item.id)} aria-label={ar?'حذف الفرع':'Supprimer l’agence'}><Trash2 className="h-4 w-4"/></Button>}
      </div>)}
      {branches.length===0&&<p className="text-sm text-muted-foreground">{ar?'لم تتم إضافة أي فرع بعد.':'Aucune agence ajoutée pour le moment.'}</p>}
     </div>
    </>}
   {maxBranches===0 && branches.length>0 && <p className="text-xs text-muted-foreground">{ar?'انتهى الاشتراك؛ بيانات الفروع محفوظة ويمكنك الاطلاع عليها بعد التجديد.':'Abonnement expiré : vos agences sont conservées en lecture seule jusqu’au renouvellement.'}</p>}
  </section>
 );
}
