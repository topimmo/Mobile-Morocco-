import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { Ad, AdPlacement, AdStatus } from '@/types/ads';

// Production starts with no legacy/demo advertisements. Commercial campaigns are
// served independently from the verified Supabase booking pipeline.

interface AdsContextType {
  ads: Ad[];
  getAdsByPlacement: (placement: AdPlacement) => Ad[];
  getApprovedAdsByPlacement: (placement: AdPlacement) => Ad[];
  addAd: (ad: Omit<Ad, 'id' | 'createdAt' | 'updatedAt' | 'views' | 'clicks'>) => void;
  updateAd: (id: string, updates: Partial<Ad>) => void;
  deleteAd: (id: string) => void;
  toggleAdEnabled: (id: string) => void;
  updateAdStatus: (id: string, status: AdStatus) => void;
  recordView: (id: string) => void;
  recordClick: (id: string) => void;
}

const AdsContext = createContext<AdsContextType | undefined>(undefined);

export function AdsProvider({ children }: { children: ReactNode }) {
  const [ads, setAds] = useState<Ad[]>([]);

  const getAdsByPlacement = useCallback((placement: AdPlacement) => {
    return ads
      .filter(ad => ad.placement === placement)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [ads]);

  const getApprovedAdsByPlacement = useCallback((placement: AdPlacement) => {
    const now = Date.now();
    return ads
      .filter(ad => {
        if (ad.placement !== placement || ad.status !== 'approved' || !ad.enabled) return false;
        const startsAt = ad.startDate ? Date.parse(ad.startDate) : Date.parse(ad.createdAt);
        const endsAt = ad.endDate || ad.expiresAt;
        return Number.isFinite(startsAt) && startsAt <= now &&
          (!endsAt || (Number.isFinite(Date.parse(endsAt)) && Date.parse(endsAt) >= now));
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [ads]);

  const addAd = useCallback((adData: Omit<Ad, 'id' | 'createdAt' | 'updatedAt' | 'views' | 'clicks'>) => {
    const newAd: Ad = {
      ...adData,
      id: Date.now().toString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      views: 0,
      clicks: 0,
    };
    setAds(prev => [...prev, newAd]);
  }, []);

  const updateAd = useCallback((id: string, updates: Partial<Ad>) => {
    setAds(prev => prev.map(ad => 
      ad.id === id 
        ? { ...ad, ...updates, updatedAt: new Date().toISOString() }
        : ad
    ));
  }, []);

  const deleteAd = useCallback((id: string) => {
    setAds(prev => prev.filter(ad => ad.id !== id));
  }, []);

  const toggleAdEnabled = useCallback((id: string) => {
    setAds(prev => prev.map(ad => 
      ad.id === id 
        ? { ...ad, enabled: !ad.enabled, updatedAt: new Date().toISOString() }
        : ad
    ));
  }, []);

  const updateAdStatus = useCallback((id: string, status: AdStatus) => {
    setAds(prev => prev.map(ad => 
      ad.id === id 
        ? { ...ad, status, updatedAt: new Date().toISOString() }
        : ad
    ));
  }, []);

  const recordView = useCallback((id: string) => {
    setAds(prev => prev.map(ad => 
      ad.id === id 
        ? { ...ad, views: ad.views + 1 }
        : ad
    ));
  }, []);

  const recordClick = useCallback((id: string) => {
    setAds(prev => prev.map(ad => 
      ad.id === id 
        ? { ...ad, clicks: ad.clicks + 1 }
        : ad
    ));
  }, []);

  return (
    <AdsContext.Provider value={{
      ads,
      getAdsByPlacement,
      getApprovedAdsByPlacement,
      addAd,
      updateAd,
      deleteAd,
      toggleAdEnabled,
      updateAdStatus,
      recordView,
      recordClick,
    }}>
      {children}
    </AdsContext.Provider>
  );
}

export function useAds() {
  const context = useContext(AdsContext);
  if (context === undefined) {
    throw new Error('useAds must be used within an AdsProvider');
  }
  return context;
}
