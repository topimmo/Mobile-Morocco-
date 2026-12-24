import { supabase } from './client';
import type { Database } from '@/types/supabase';
import { invalidateHomepageCache } from '@/lib/cache';

export type ListingStatus = 'pending' | 'approved' | 'rejected' | 'hidden';
export type StoreType = 'shop' | 'individual';
export type ItemType = 'phone' | 'spare_part' | 'equipment' | 'computer' | 'computer_part' | 'donor_phone' | 'gaming';
export type ItemCondition = 'new' | 'used';

type Store = Database['public']['Tables']['stores']['Row'];
type StoreInsert = Database['public']['Tables']['stores']['Insert'];
type StoreUpdate = Database['public']['Tables']['stores']['Update'];
type StoreImage = Database['public']['Tables']['store_images']['Row'];
type Item = Database['public']['Tables']['items']['Row'];
type ItemImage = Database['public']['Tables']['item_images']['Row'];
type RepairService = Database['public']['Tables']['repair_services']['Row'];
type City = Database['public']['Tables']['cities']['Row'];
type Neighborhood = Database['public']['Tables']['neighborhoods']['Row'];

export interface StoreWithRelations extends Store {
  images?: StoreImage[];
  city?: City | null;
  neighborhood?: Neighborhood | null;
  items_count?: number;
  services_count?: number;
}

export interface ItemWithRelations extends Omit<Item, 'gaming_details' | 'phone_details' | 'details' | 'published_at' | 'expires_at' | 'expired_at' | 'renewal_count'> {
  published_at?: Item['published_at'];
  expires_at?: Item['expires_at'];
  expired_at?: Item['expired_at'];
  renewal_count?: Item['renewal_count'];
  gaming_details?: Item['gaming_details'];
  details?: Item['details'];
  images?: ItemImage[];
  store?: Store | null;
  city?: City | null;
  neighborhood?: Neighborhood | null;
  phone_details?: {
    color?: string;
    storage?: string;
    ram?: string;
    battery_health?: number;
    warranty?: boolean;
    accessories?: string[];
    sim_type?: string;
    network?: string;
  };
}

export interface ServiceWithRelations extends RepairService {
  store?: Store | null;
  city?: City | null;
  neighborhood?: Neighborhood | null;
}

export interface StoreFilters {
  cityId?: string;
  neighborhoodId?: string;
  storeType?: StoreType;
  status?: ListingStatus;
  keyword?: string;
}

export interface ItemFilters {
  storeId?: string;
  itemType?: ItemType;
  condition?: ItemCondition;
  cityId?: string;
  neighborhoodId?: string;
  status?: ListingStatus;
  keyword?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
}

export interface ServiceFilters {
  storeId?: string;
  cityId?: string;
  neighborhoodId?: string;
  status?: ListingStatus;
  keyword?: string;
}

export interface PaginationOptions {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

// ============ STORE FUNCTIONS ============

export async function getStores(
  filters: StoreFilters = {},
  pagination: PaginationOptions = {}
): Promise<{ data: StoreWithRelations[]; count: number }> {
  try {
    const { page = 1, limit = 12, sortBy = 'created_at', sortOrder = 'desc' } = pagination;
    const offset = (page - 1) * limit;

    let query = supabase
      .from('stores')
      .select(`
        *,
        images:store_images(*),
        city:cities(*),
        neighborhood:neighborhoods(*)
      `, { count: 'exact' })
      .eq('status', filters.status || 'approved');

    if (filters.cityId) {
      query = query.eq('city_id', filters.cityId);
    }

    if (filters.neighborhoodId) {
      query = query.eq('neighborhood_id', filters.neighborhoodId);
    }

    if (filters.storeType) {
      query = query.eq('store_type', filters.storeType);
    }

    if (filters.keyword) {
      query = query.or(`name_fr.ilike.%${filters.keyword}%,name_ar.ilike.%${filters.keyword}%,description_fr.ilike.%${filters.keyword}%,description_ar.ilike.%${filters.keyword}%`);
    }

    query = query.order(sortBy, { ascending: sortOrder === 'asc' })
      .range(offset, offset + limit - 1);

    const { data, error, count } = await query;

    if (error) {
      console.error('Error fetching stores:', error);
      return { data: [], count: 0 };
    }

    return { data: (data as StoreWithRelations[]) || [], count: count || 0 };
  } catch (err) {
    console.error('Error fetching stores:', err);
    return { data: [], count: 0 };
  }
}

export async function getStoreBySlug(slug: string): Promise<StoreWithRelations | null> {
  const { data, error } = await supabase
    .from('stores')
    .select(`
      *,
      images:store_images(*),
      city:cities(*),
      neighborhood:neighborhoods(*)
    `)
    .eq('slug', slug)
    .eq('status', 'approved')
    .maybeSingle();

  if (error) {
    console.error('Error fetching store:', error);
    return null;
  }

  return data as StoreWithRelations;
}

/**
 * Fetch store with all its items in a single operation
 * Optimized to avoid N+1 query pattern
 */
export async function getStoreWithItems(slug: string): Promise<{
  store: StoreWithRelations | null;
  items: ItemWithRelations[];
}> {
  try {
    // Fetch store first
    const { data: store, error: storeError } = await supabase
      .from('stores')
      .select(`
        *,
        images:store_images(*),
        city:cities(*),
        neighborhood:neighborhoods(*)
      `)
      .eq('slug', slug)
      .maybeSingle();

    if (storeError || !store) {
      console.error('Error fetching store:', storeError);
      return { store: null, items: [] };
    }

    // Fetch items for this store
    const { data: items, error: itemsError } = await supabase
      .from('items')
      .select(`
        *,
        images:item_images(*)
      `)
      .eq('store_id', store.id)
      .eq('status', 'approved')
      .order('created_at', { ascending: false });

    if (itemsError) {
      console.error('Error fetching store items:', itemsError);
      return { store: store as StoreWithRelations, items: [] };
    }

    return { store: store as StoreWithRelations, items: (items || []) as ItemWithRelations[] };
  } catch (err) {
    console.error('Error fetching store with items:', err);
    return { store: null, items: [] };
  }
}

export async function getStoreById(id: string): Promise<StoreWithRelations | null> {
  const { data, error } = await supabase
    .from('stores')
    .select(`
      *,
      images:store_images(*),
      city:cities(*),
      neighborhood:neighborhoods(*)
    `)
    .eq('id', id)
    .maybeSingle();

  if (error) {
    console.error('Error fetching store:', error);
    return null;
  }

  return data as StoreWithRelations;
}

export async function getStoreByUserId(userId: string): Promise<StoreWithRelations | null> {
  const { data, error } = await supabase
    .from('stores')
    .select(`
      *,
      images:store_images(*),
      city:cities(*),
      neighborhood:neighborhoods(*)
    `)
    .eq('user_id', userId)
    .maybeSingle();

  if (error && error.code !== 'PGRST116') {
    console.error('Error fetching store:', error);
    return null;
  }

  return data as StoreWithRelations;
}

export async function createStore(store: StoreInsert): Promise<Store | null> {
  const { data, error } = await supabase
    .from('stores')
    .insert(store)
    .select()
    .single();

  if (error) {
    console.error('Error creating store:', error);
    return null;
  }

  return data;
}

export async function updateStore(id: string, update: StoreUpdate): Promise<Store | null> {
  const { data, error } = await supabase
    .from('stores')
    .update({ ...update, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating store:', error);
    return null;
  }

  return data;
}

export async function incrementStoreClicks(id: string, type: 'whatsapp' | 'phone' | 'view'): Promise<void> {
  await supabase.rpc('increment_store_counter', { 
    p_store_id: id,
    p_counter_type: type
  });
}

// ============ ITEM FUNCTIONS ============

export async function getItems(
  filters: ItemFilters = {},
  pagination: PaginationOptions = {}
): Promise<{ data: ItemWithRelations[]; count: number }> {
  try {
    const { page = 1, limit = 12, sortBy = 'created_at', sortOrder = 'desc' } = pagination;
    const offset = (page - 1) * limit;

    let query = supabase
      .from('items')
      .select(`
        *,
        images:item_images(*),
        store:stores!inner(*),
        city:cities(*),
        neighborhood:neighborhoods(*)
      `, { count: 'exact' })
      .eq('status', filters.status || 'approved')
      .eq('store.status', 'approved');

    if (filters.storeId) {
      query = query.eq('store_id', filters.storeId);
    }

    if (filters.itemType) {
      query = query.eq('item_type', filters.itemType);
    }

    if (filters.condition) {
      query = query.eq('condition', filters.condition);
    }

    if (filters.cityId) {
      query = query.eq('city_id', filters.cityId);
    }

    if (filters.neighborhoodId) {
      query = query.eq('neighborhood_id', filters.neighborhoodId);
    }

    if (filters.brand) {
      query = query.eq('brand', filters.brand);
    }

    if (filters.minPrice !== undefined) {
      query = query.gte('price', filters.minPrice);
    }

    if (filters.maxPrice !== undefined) {
      query = query.lte('price', filters.maxPrice);
    }

    if (filters.keyword) {
      query = query.or(`title_fr.ilike.%${filters.keyword}%,title_ar.ilike.%${filters.keyword}%,description_fr.ilike.%${filters.keyword}%,description_ar.ilike.%${filters.keyword}%,brand.ilike.%${filters.keyword}%,model.ilike.%${filters.keyword}%`);
    }

    query = query.order(sortBy, { ascending: sortOrder === 'asc' })
      .range(offset, offset + limit - 1);

    const { data, error, count } = await query;

    if (error) {
      console.error('Error fetching items:', error);
      return { data: [], count: 0 };
    }

    return { data: (data as ItemWithRelations[]) || [], count: count || 0 };
  } catch (err) {
    console.error('Error fetching items:', err);
    return { data: [], count: 0 };
  }
}

export async function getItemBySlug(slug: string): Promise<ItemWithRelations | null> {
  try {
    const { data, error } = await supabase
      .from('items')
      .select(`
        *,
        images:item_images(*),
        store:stores!inner(*, images:store_images(*), city:cities(*)),
        city:cities(*),
        neighborhood:neighborhoods(*)
      `)
      .eq('slug', slug)
      .eq('status', 'approved')
      .eq('store.status', 'approved')
      .maybeSingle();

    if (error || !data) {
      if (error) console.error('Error fetching item:', error);
      return null;
    }

    return data as ItemWithRelations;
  } catch (err) {
    console.error('Error fetching item:', err);
    return null;
  }
}

/**
 * Fetch item with related similar items in a single operation
 * Avoids N+1 by fetching similar items in parallel
 */
export async function getItemWithSimilar(slug: string, similarLimit: number = 4): Promise<{
  item: ItemWithRelations | null;
  similarItems: ItemWithRelations[];
}> {
  try {
    // Fetch main item first
    const { data: item, error } = await supabase
      .from('items')
      .select(`
        *,
        images:item_images(*),
        store:stores!inner(*, images:store_images(*), city:cities(*)),
        city:cities(*),
        neighborhood:neighborhoods(*)
      `)
      .eq('slug', slug)
      .eq('status', 'approved')
      .eq('store.status', 'approved')
      .maybeSingle();

    if (error || !item) {
      if (error) console.error('Error fetching item:', error);
      return { item: null, similarItems: [] };
    }

    // Fetch similar items in parallel (same type and condition, excluding current)
    const { data: similarData } = await supabase
      .from('items')
      .select(`
        *,
        images:item_images(*),
        store:stores!inner(status)
      `)
      .eq('status', 'approved')
      .eq('store.status', 'approved')
      .eq('item_type', item.item_type)
      .neq('id', item.id)
      .order('created_at', { ascending: false })
      .limit(similarLimit + 1); // Fetch one extra in case we need to filter

    const similarItems = (similarData || [])
      .slice(0, similarLimit) as ItemWithRelations[];

    return { item: item as ItemWithRelations, similarItems };
  } catch (err) {
    console.error('Error fetching item with similar:', err);
    return { item: null, similarItems: [] };
  }
}

export async function getItemById(id: string): Promise<ItemWithRelations | null> {
  try {
    const { data, error } = await supabase
      .from('items')
      .select(`
        *,
        images:item_images(*),
        store:stores(*),
        city:cities(*),
        neighborhood:neighborhoods(*)
      `)
      .eq('id', id)
      .maybeSingle();

    if (error || !data) {
      console.error('Error fetching item:', error);
      return null;
    }

    return data as ItemWithRelations;
  } catch (err) {
    console.error('Error fetching item:', err);
    return null;
  }
}

export async function getItemsByStoreId(
  storeId: string,
  filters: ItemFilters = {},
  pagination: PaginationOptions = {}
): Promise<{ data: ItemWithRelations[]; count: number }> {
  return getItems({ ...filters, storeId }, pagination);
}

export async function createItem(item: Database['public']['Tables']['items']['Insert']): Promise<Item | null> {
  const { data, error } = await supabase
    .from('items')
    .insert(item)
    .select()
    .single();

  if (error) {
    console.error('Error creating item:', error);
    return null;
  }

  // Invalidate homepage cache when new item is created
  invalidateHomepageCache();

  return data;
}

export async function updateItem(id: string, update: Database['public']['Tables']['items']['Update']): Promise<Item | null> {
  const { data, error } = await supabase
    .from('items')
    .update({ ...update, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating item:', error);
    return null;
  }

  // Invalidate cache on status changes (e.g., approval)
  if (update.status) {
    invalidateHomepageCache();
  }

  return data;
}

export async function deleteItem(id: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('items')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error || !data) {
    if (error) console.error('Error deleting item:', error);
    return false;
  }

  // Invalidate cache only after the database confirms a deleted row.
  invalidateHomepageCache();
  return true;
}

export async function incrementItemClicks(id: string, type: 'whatsapp' | 'phone' | 'view'): Promise<void> {
  await supabase.rpc('increment_item_counter', { 
    p_item_id: id,
    p_counter_type: type
  });
}

// ============ REPAIR SERVICE FUNCTIONS ============

export async function getRepairServices(
  filters: ServiceFilters = {},
  pagination: PaginationOptions = {}
): Promise<{ data: ServiceWithRelations[]; count: number }> {
  try {
    const { page = 1, limit = 12, sortBy = 'created_at', sortOrder = 'desc' } = pagination;
    const offset = (page - 1) * limit;

    let query = supabase
      .from('repair_services')
      .select(`
        *,
        store:stores!inner(*, images:store_images(*)),
        city:cities(*),
        neighborhood:neighborhoods(*)
      `, { count: 'exact' })
      .eq('status', filters.status || 'approved')
      .eq('store.status', 'approved');

    if (filters.storeId) {
      query = query.eq('store_id', filters.storeId);
    }

    if (filters.cityId) {
      query = query.eq('city_id', filters.cityId);
    }

    if (filters.neighborhoodId) {
      query = query.eq('neighborhood_id', filters.neighborhoodId);
    }

    if (filters.keyword) {
      query = query.or(`service_name_fr.ilike.%${filters.keyword}%,service_name_ar.ilike.%${filters.keyword}%,description_fr.ilike.%${filters.keyword}%,description_ar.ilike.%${filters.keyword}%`);
    }

    query = query.order(sortBy, { ascending: sortOrder === 'asc' })
      .range(offset, offset + limit - 1);

    const { data, error, count } = await query;

    if (error) {
      console.error('Error fetching services:', error);
      return { data: [], count: 0 };
    }

    return { data: (data as ServiceWithRelations[]) || [], count: count || 0 };
  } catch (err) {
    console.error('Error fetching services:', err);
    return { data: [], count: 0 };
  }
}

export async function getServiceBySlug(slug: string): Promise<ServiceWithRelations | null> {
  const { data, error } = await supabase
    .from('repair_services')
    .select(`
      *,
      store:stores!inner(*, images:store_images(*), city:cities(*)),
      city:cities(*),
      neighborhood:neighborhoods(*)
    `)
    .eq('slug', slug)
    .eq('status', 'approved')
    .eq('store.status', 'approved')
    .maybeSingle();

  if (error) {
    console.error('Error fetching service:', error);
    return null;
  }

  return data as ServiceWithRelations;
}

export async function getServicesByStoreId(
  storeId: string,
  filters: ServiceFilters = {},
  pagination: PaginationOptions = {}
): Promise<{ data: ServiceWithRelations[]; count: number }> {
  return getRepairServices({ ...filters, storeId }, pagination);
}

export async function createService(service: Database['public']['Tables']['repair_services']['Insert']): Promise<RepairService | null> {
  const { data, error } = await supabase
    .from('repair_services')
    .insert(service)
    .select()
    .single();

  if (error) {
    console.error('Error creating service:', error);
    return null;
  }

  return data;
}

export async function updateService(id: string, update: Database['public']['Tables']['repair_services']['Update']): Promise<RepairService | null> {
  const { data, error } = await supabase
    .from('repair_services')
    .update({ ...update, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating service:', error);
    return null;
  }

  return data;
}

export async function deleteService(id: string): Promise<boolean> {
  const { error } = await supabase
    .from('repair_services')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting service:', error);
    return false;
  }

  return true;
}

export async function incrementServiceClicks(id: string, type: 'whatsapp' | 'phone' | 'view'): Promise<void> {
  await supabase.rpc('increment_service_counter', { 
    p_service_id: id,
    p_counter_type: type
  });
}

// ============ IMAGE UPLOAD HELPERS ============

export async function uploadStoreImage(storeId: string, file: File, _isCover = false): Promise<StoreImage | null> {
  const formData = new FormData();
  formData.append('action', 'submit');
  formData.append('mediaType', 'store');
  formData.append('entityId', storeId);
  formData.append('file', file, file.name || 'store-photo');
  const { data, error } = await supabase.functions.invoke('media-review', { body: formData });
  if (error || !data?.success) {
    console.error('Store image moderation submission failed:', error || data?.error);
    return null;
  }
  // Pending images are intentionally not inserted into the public store gallery.
  return null;
}

export async function uploadItemImage(itemId: string, file: File): Promise<ItemImage | null> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  const user = authData?.user;
  if (authError || !user) return null;

  const fileExt = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'jpg';
  const fileName = `${user.id}/${itemId}/${Date.now()}.${fileExt}`;
  
  const { error: uploadError } = await supabase.storage
    .from('item-images')
    .upload(fileName, file);

  if (uploadError) {
    console.error('Error uploading image:', uploadError);
    return null;
  }

  const { data: { publicUrl } } = supabase.storage
    .from('item-images')
    .getPublicUrl(fileName);

  const { data, error } = await supabase
    .from('item_images')
    .insert({
      item_id: itemId,
      image_url: publicUrl,
    })
    .select()
    .single();

  if (error) {
    console.error('Error saving image record:', error);
    return null;
  }

  return data;
}

// ============ UTILITY FUNCTIONS ============

export function getStoreName(store: Store, language: string): string {
  return language === 'ar' ? store.name_ar : store.name_fr;
}

export function getItemTitle(item: Item, language: string): string {
  return language === 'ar' ? item.title_ar : item.title_fr;
}

export function getServiceName(service: RepairService, language: string): string {
  return language === 'ar' ? service.service_name_ar : service.service_name_fr;
}
