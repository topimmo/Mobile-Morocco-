import { useMemo, useState } from 'react';
import { Search, ChevronDown, Check, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Props = {
  language: 'ar' | 'fr';
  deviceType: 'phone' | 'computer';
  brand: string;
  model: string;
  onBrandChange: (value: string) => void;
  onModelChange: (value: string) => void;
};

const PHONE_BRANDS = ['Apple','Samsung','Xiaomi','OPPO','Huawei','Alcatel','ASUS','Blackview','Google','Honor','Infinix','Lenovo','Motorola','Nokia','OnePlus','realme','Tecno','TCL','Sony','Nothing','Vivo','ZTE','Wiko','Meizu','HTC','LG','Microsoft','itel','Doogee','Ulefone','Oukitel','Cubot','Fairphone','CAT','BQ','Sharp','Gionee','Lava','Coolpad','Other'];
const COMPUTER_BRANDS = ['Apple','Acer','ASUS','Dell','HP','Lenovo','Microsoft','MSI','Samsung','Huawei','LG','Gigabyte','Razer','Alienware','Toshiba','Fujitsu','Sony','Intel','Framework','Chuwi','Medion','Other'];
const PHONE_MODELS: Record<string,string[]> = {
 Apple:['iPhone 17 Pro Max','iPhone 17 Pro','iPhone 17','iPhone 16 Pro Max','iPhone 16 Pro','iPhone 16','iPhone 15 Pro Max','iPhone 15 Pro','iPhone 15','iPhone 14','iPhone 13','iPhone 12'],
 Samsung:['Galaxy S25 Ultra','Galaxy S25+','Galaxy S25','Galaxy S24 Ultra','Galaxy S24','Galaxy A56','Galaxy A36','Galaxy A26','Galaxy A16','Galaxy Z Fold','Galaxy Z Flip'],
 Xiaomi:['Xiaomi 15 Ultra','Xiaomi 15','Xiaomi 14T Pro','Xiaomi 14T','Redmi Note 14 Pro+','Redmi Note 14 Pro','Redmi Note 14','Redmi 14C','POCO X7 Pro','POCO F7'],
 Huawei:['Pura 70 Pro','Pura 70','P60 Pro','Mate  X6','Nova 13','Nova 12'],
 OPPO:['Find X8 Pro','Find X8','Reno 13 Pro','Reno 13','A5 Pro'],
 Honor:['Magic7 Pro','Magic6 Pro','200 Pro','200','X9c','X8c'],
 Infinix:['Zero 40','Note 50 Pro','Note 40 Pro','Hot 50 Pro'],
 Tecno:['Camon 40 Pro','Camon 30','Phantom V Fold2','Spark 30 Pro'],
 Google:['Pixel 9 Pro XL','Pixel 9 Pro','Pixel 9','Pixel 8a'],
 OnePlus:['OnePlus 13','OnePlus 12','Nord 4'],
 realme:['GT 7 Pro','12 Pro+','C75']
};
const COMPUTER_MODELS: Record<string,string[]> = {
 Apple:['MacBook Air 13','MacBook Air 15','MacBook Pro 14','MacBook Pro 16','iMac','Mac mini','Mac Studio'],
 Dell:['XPS 13','XPS 15','Inspiron 15','Latitude 5450','Precision 5690','Alienware m16'],
 HP:['Pavilion 15','Envy x360','Spectre x360','EliteBook 840','ProBook 450','Victus 16','OMEN 16'],
 Lenovo:['ThinkPad T14','ThinkPad X1 Carbon','IdeaPad Slim 5','Yoga 7','Legion 5','LOQ 15'],
 ASUS:['Zenbook 14','Vivobook 15','ROG Zephyrus G14','ROG Strix G16','TUF Gaming A15'],
 Acer:['Aspire 5','Swift Go 14','Nitro 5','Predator Helios Neo 16'],
 MSI:['Katana 15','Thin 15','Stealth 16','Raider GE78'],
 Microsoft:['Surface Laptop','Surface Pro','Surface Laptop Studio'],
 Samsung:['Galaxy Book4 Pro','Galaxy Book4 Ultra'],
 Huawei:['MateBook D 16','MateBook X Pro']
};

export function BrandModelSelector({ language, deviceType, brand, model, onBrandChange, onModelChange }: Props) {
 const ar = language === 'ar';
 const [open, setOpen] = useState(false);
 const [search, setSearch] = useState('');
 const [customMode, setCustomMode] = useState(false);
 const brands = deviceType === 'phone' ? PHONE_BRANDS : COMPUTER_BRANDS;
 const models = deviceType === 'phone' ? PHONE_MODELS : COMPUTER_MODELS;
 const filtered = useMemo(() => brands.filter(item => item.toLowerCase().includes(search.trim().toLowerCase())), [brands, search]);
 const suggestions = models[brand] || [];
 const choose = (value: string) => { setCustomMode(value === 'Other'); onBrandChange(value === 'Other' ? '' : value); onModelChange(''); setOpen(false); setSearch(''); };
 return <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
  <div className="space-y-2">
   <Label>{ar ? 'العلامة التجارية' : 'Marque'}</Label>
   <button type="button" onClick={() => setOpen(true)} className="h-11 w-full rounded-lg border border-input bg-background px-3 flex items-center justify-between text-sm text-left">
    <span className={brand ? 'text-foreground' : 'text-muted-foreground'}>{brand || (ar ? 'اختر أو ابحث عن علامة تجارية' : 'Choisir ou rechercher une marque')}</span><ChevronDown className="h-4 w-4 opacity-60"/>
   </button>
   {open && <div className="fixed inset-0 z-[100] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" onMouseDown={e => { if (e.target === e.currentTarget) setOpen(false); }}>
    <div role="dialog" aria-modal="true" className="bg-background w-full sm:max-w-lg max-h-[88dvh] rounded-t-2xl sm:rounded-2xl p-5 flex flex-col shadow-2xl">
     <div className="flex items-start justify-between gap-3 mb-4"><div><h3 className="font-semibold text-lg">{ar ? 'اختر العلامة التجارية' : 'Choisir la marque'}</h3><p className="text-sm text-muted-foreground">{ar ? 'العلامات الأكثر شيوعاً أولاً، أو اكتب اسم أي علامة.' : 'Les marques populaires en premier, ou saisissez une autre marque.'}</p></div><button type="button" aria-label="Close" onClick={() => setOpen(false)} className="rounded-full p-2 hover:bg-muted"><X className="h-5 w-5"/></button></div>
     <div className="relative mb-3"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"/><Input autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder={ar ? 'ابحث عن علامة تجارية' : 'Rechercher une marque'} className="pl-10 h-12"/></div>
     <div className="text-xs uppercase tracking-wide text-muted-foreground py-2">{ar ? 'العلامات التجارية' : 'Marques'} · {filtered.length}</div>
     <div className="overflow-y-auto min-h-0 flex-1 space-y-1">
      {filtered.map((item,index) => <button key={item} type="button" onClick={() => choose(item)} className="w-full min-h-12 rounded-lg px-3 flex items-center justify-between text-left hover:bg-muted active:bg-muted"><span className="flex items-center gap-3"><span className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center text-xs font-bold">{item === 'Other' ? '＋' : item.slice(0,2).toUpperCase()}</span>{item === 'Other' ? (ar ? 'علامة أخرى — كتابة الاسم' : 'Autre marque — saisir le nom') : item}</span>{brand === item && <Check className="h-4 w-4 text-primary"/>}</button>)}
      {filtered.length === 0 && <p className="text-sm text-muted-foreground p-4">{ar ? 'لا توجد نتيجة. يمكنك كتابة الاسم أدناه.' : 'Aucun résultat. Vous pouvez saisir le nom ci-dessous.'}</p>}
     </div>
     <div className="pt-3 border-t mt-3 space-y-2"><Label>{ar ? 'أو اكتب العلامة بنفسك' : 'Ou saisir une marque personnalisée'}</Label><div className="flex gap-2"><Input value={search} onChange={e => setSearch(e.target.value)} placeholder={ar ? 'اسم العلامة' : 'Nom de la marque'}/><button type="button" disabled={!search.trim()} onClick={() => choose(search.trim())} className="rounded-lg bg-primary text-primary-foreground px-4 text-sm disabled:opacity-40">{ar ? 'اعتماد' : 'Valider'}</button></div></div>
    </div>
   </div>}
   {(customMode || (brand && !brands.includes(brand))) && <Input className="mt-2" value={brand} onChange={e => onBrandChange(e.target.value)} placeholder={ar ? 'اكتب العلامة' : 'Saisir la marque'}/ >}
  </div>
  <div className="space-y-2">
   <Label>{ar ? 'الموديل' : 'Modèle'}</Label>
   <Input list="device-model-suggestions" value={model} onChange={e => onModelChange(e.target.value)} placeholder={ar ? 'ابحث أو اكتب الموديل' : 'Rechercher ou saisir le modèle'}/>
   <datalist id="device-model-suggestions">{suggestions.map(value => <option key={value} value={value}/>)}</datalist>
   <p className="text-xs text-muted-foreground">{ar ? 'يمكنك اختيار موديل مقترح أو كتابة أي موديل غير موجود.' : 'Choisissez une suggestion ou saisissez tout autre modèle.'}</p>
  </div>
 </div>;
}
