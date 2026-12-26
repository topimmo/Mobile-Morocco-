export interface CatalogActionProduct {
  id: string;
  title: string;
  price: number;
  currency: string;
  condition: 'new' | 'used' | 'refurbished';
  image: string;
  images?: string[];
  sellerName: string;
  sellerRating: number;
  location: string;
  phoneNumber?: string;
  showPhoneNumber?: boolean;
  enableWhatsApp?: boolean;
  isPremium?: boolean;
  isFeatured?: boolean;
  specs?: Record<string, string | number | boolean | null>;
  dateAdded?: string;
  deviceType?: 'phone' | 'computer';
}
