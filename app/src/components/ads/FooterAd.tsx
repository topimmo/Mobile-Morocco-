import { useLocation } from 'react-router-dom';
import { BannerSlot } from '@/components/common/BannerSlot';
import type { PageKey } from '@/lib/supabase/ads';

interface FooterAdProps {
  className?: string;
}

function pageForPath(pathname: string): PageKey {
  if (pathname === '/') return 'home';
  if (pathname.startsWith('/category')) return 'category';
  if (pathname.startsWith('/search')) return 'listings';
  if (pathname.startsWith('/product') || pathname.startsWith('/item/')) return 'item_details';
  if (pathname.startsWith('/stores/')) return 'store_details';
  if (pathname.startsWith('/stores')) return 'stores';
  if (pathname.startsWith('/repair-shops')) return 'repair_shops';
  if (pathname.startsWith('/services')) return 'services';
  if (pathname.startsWith('/phones')) return 'phones';
  if (pathname.startsWith('/computers')) return 'computers';
  if (pathname.startsWith('/computer-parts')) return 'computer-parts';
  if (pathname.startsWith('/phone-parts')) return 'spare_parts';
  if (pathname.startsWith('/equipment')) return 'equipment';
  return 'listings';
}

export function FooterAd({ className = '' }: FooterAdProps) {
  const { pathname } = useLocation();
  return <BannerSlot page={pageForPath(pathname)} slot="bottom" className={className} />;
}
