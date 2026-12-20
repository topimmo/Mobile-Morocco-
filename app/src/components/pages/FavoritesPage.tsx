import { Link } from 'react-router-dom';
import { Heart, Trash2, MapPin, ArrowRight, ImageOff } from 'lucide-react';
import { PublicLayout } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { Button } from '@/components/ui/button';
import { useFavorites } from '@/contexts/FavoritesContext';
import { useLanguage } from '@/contexts/LanguageContext';

export function FavoritesPage() {
  const { favorites, removeFromFavorites, clearFavorites } = useFavorites();
  const { language, isRTL } = useLanguage();
  const ar = language === 'ar';
  const conditionLabel = (condition: string) => {
    if (condition === 'new') return ar ? 'جديد' : 'Neuf';
    if (condition === 'refurbished') return ar ? 'مجدّد' : 'Reconditionné';
    return ar ? 'مستعمل' : 'Occasion';
  };

  return (
    <PublicLayout>
      <SEO title={ar ? 'المفضلة' : 'Mes favoris'} description={ar ? 'قائمة الإعلانات المحفوظة الخاصة بك.' : 'Votre liste personnelle d’annonces enregistrées.'} canonical="/favorites" noindex />
      <section className="container mx-auto px-4 py-8 md:py-12" dir={isRTL ? 'rtl' : 'ltr'}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-8">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-[#D65B2A] uppercase">{ar ? 'قائمتك الخاصة' : 'Votre sélection'}</p>
            <h1 className="mt-2 text-2xl md:text-3xl font-bold text-[#17212B]">{ar ? 'المفضلة' : 'Mes favoris'}</h1>
            <p className="mt-1 text-sm text-[#687482]">{ar ? `${favorites.length} إعلان محفوظ` : `${favorites.length} annonce(s) enregistrée(s)`}</p>
          </div>
          {favorites.length > 0 && (
            <Button type="button" variant="outline" onClick={clearFavorites} className="border-[#E7E2D9] text-[#687482] hover:text-red-600">
              <Trash2 className="h-4 w-4 mr-2" />{ar ? 'مسح القائمة' : 'Tout supprimer'}
            </Button>
          )}
        </div>

        {favorites.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D9D3C9] bg-white p-10 md:p-14 text-center">
            <Heart className="mx-auto h-10 w-10 text-[#D65B2A]" />
            <h2 className="mt-4 text-lg font-semibold text-[#17212B]">{ar ? 'لم تحفظ أي إعلان بعد' : 'Aucune annonce enregistrée'}</h2>
            <p className="mt-2 text-sm text-[#687482]">{ar ? 'اضغط على رمز القلب في أي إعلان لإضافته إلى هذه القائمة.' : 'Appuyez sur le cœur d’une annonce pour la retrouver ici.'}</p>
            <Link to="/phones" className="mt-6 inline-flex">
              <Button className="bg-[#D65B2A] text-white hover:bg-[#B94A20]">{ar ? 'اكتشف الإعلانات' : 'Découvrir les annonces'}<ArrowRight className="h-4 w-4 ml-2" /></Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
            {favorites.map((item) => (
              <article key={item.id} className="overflow-hidden rounded-xl border border-[#E7E2D9] bg-white">
                <Link to={`/listing/${item.id}`} className="block">
                  <div className="aspect-square sm:aspect-[4/3] bg-[#F1EEE8] overflow-hidden">
                    {item.image ? <img src={item.image && !/mobile[-_ ]?morocco|\/logo(?:[._/?-]|$)|brand-mark\.svg/i.test(item.image) ? item.image : "/catalog-placeholder.svg"} alt={item.title} onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = "/catalog-placeholder.svg"; }} className="h-full w-full object-cover" loading="lazy" /> : <div className="flex h-full items-center justify-center text-gray-300"><ImageOff className="h-9 w-9" /></div>}
                  </div>
                </Link>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <Link to={`/listing/${item.id}`} className="min-w-0 flex-1">
                      <h2 className="line-clamp-2 text-sm font-semibold text-[#17212B] hover:text-[#B95120]">{item.title}</h2>
                    </Link>
                    <button type="button" aria-label={ar ? 'إزالة من المفضلة' : 'Retirer des favoris'} onClick={() => removeFromFavorites(item.id)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F8EDE8] text-[#D65B2A] hover:bg-[#F2D9CE]">
                      <Heart className="h-4 w-4 fill-current" />
                    </button>
                  </div>
                  <p className="mt-2 text-base font-bold text-[#D65B2A]">{item.price.toLocaleString(language === 'ar' ? 'ar-MA' : 'fr-MA')} {item.currency || 'MAD'}</p>
                  <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[#687482]">
                    <span>{conditionLabel(item.condition)}</span>
                    <span className="flex min-w-0 items-center gap-1 truncate"><MapPin className="h-3.5 w-3.5 shrink-0" />{item.location || 'Maroc'}</span>
                  </div>
                  <p className="mt-2 truncate text-xs text-[#687482]">{ar ? 'البائع: ' : 'Vendeur : '}{item.sellerName}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </PublicLayout>
  );
}

export default FavoritesPage;
