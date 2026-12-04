import React, { createContext, useContext, useState, useEffect, ReactNode, useMemo, useCallback } from 'react';
import { trackComparisonAdded } from '@/services/analyticsService';

interface Product {
  id: string;
  title: string;
  price: number;
  currency: string;
  condition: "new" | "used" | "refurbished";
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
  specs?: any;
  deviceType?: 'phone' | 'computer';
}

interface ComparisonContextType {
  comparisonList: Product[];
  addToComparison: (product: Product) => boolean;
  removeFromComparison: (productId: string) => void;
  isInComparison: (productId: string) => boolean;
  clearComparison: () => void;
  maxItems: number;
}

const ComparisonContext = createContext<ComparisonContextType | undefined>(undefined);

export const ComparisonProvider = ({ children }: { children: ReactNode }) => {
  const maxItems = 3; // Maximum number of items to compare
  const [comparisonList, setComparisonList] = useState<Product[]>(() => {
    try {
      const savedComparison = localStorage.getItem('mobilemorocco-comparison');
      const parsed = savedComparison ? JSON.parse(savedComparison) : [];
      return Array.isArray(parsed) ? parsed.slice(0, maxItems) : [];
    } catch (error) {
      console.error('Error loading comparison list from localStorage:', error);
      return [];
    }
  });

  // Save comparison list to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('mobilemorocco-comparison', JSON.stringify(comparisonList));
  }, [comparisonList]);

  const addToComparison = useCallback((product: Product): boolean => {
    if (comparisonList.some(item => item.id === product.id)) return true;
    if (comparisonList.length > 0 && (comparisonList[0].deviceType || 'phone') !== (product.deviceType || 'phone')) return false;
    if (comparisonList.length >= maxItems) return false;
    setComparisonList(prev => {
      if (prev.some(item => item.id === product.id) || prev.length >= maxItems || (prev.length > 0 && (prev[0].deviceType || 'phone') !== (product.deviceType || 'phone'))) return prev;
      return [...prev, product];
    });
    trackComparisonAdded(product.id);
    return true;
  }, [comparisonList]);

  const removeFromComparison = useCallback((productId: string) => {
    setComparisonList(prev => prev.filter(item => item.id !== productId));
  }, []);

  const isInComparison = useCallback((productId: string) => {
    return comparisonList.some(item => item.id === productId);
  }, [comparisonList]);

  const clearComparison = useCallback(() => {
    setComparisonList([]);
  }, []);

  const value = useMemo(
    () => ({
      comparisonList,
      addToComparison,
      removeFromComparison,
      isInComparison,
      clearComparison,
      maxItems
    }),
    [comparisonList, addToComparison, removeFromComparison, isInComparison, clearComparison]
  );

  return (
    <ComparisonContext.Provider value={value}>
      {children}
    </ComparisonContext.Provider>
  );
};

export const useComparison = () => {
  const context = useContext(ComparisonContext);
  if (context === undefined) {
    throw new Error('useComparison must be used within a ComparisonProvider');
  }
  return context;
};