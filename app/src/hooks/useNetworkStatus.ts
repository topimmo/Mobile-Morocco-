import { useState, useEffect, useCallback } from 'react';

interface NetworkStatus {
  isOnline: boolean;
  isOffline: boolean;
  wasOffline: boolean;
}

/**
 * Hook to detect network connectivity status
 * Provides real-time online/offline detection
 */
export function useNetworkStatus(): NetworkStatus {
  const [isOnline, setIsOnline] = useState(() => 
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [wasOffline, setWasOffline] = useState(false);

  const handleOnline = useCallback(() => {
    setIsOnline(true);
    // Keep wasOffline true for a moment so UI can show "back online" message
    setTimeout(() => setWasOffline(false), 3000);
  }, []);

  const handleOffline = useCallback(() => {
    setIsOnline(false);
    setWasOffline(true);
  }, []);

  useEffect(() => {
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [handleOnline, handleOffline]);

  return {
    isOnline,
    isOffline: !isOnline,
    wasOffline,
  };
}

interface NetworkInformation extends EventTarget {
  effectiveType?: string;
}

type NavigatorWithNetworkInformation = Navigator & {
  connection?: NetworkInformation;
  mozConnection?: NetworkInformation;
  webkitConnection?: NetworkInformation;
};

/**
 * Hook for detecting slow network connections
 */
export function useSlowConnection(): boolean {
  const [isSlowConnection, setIsSlowConnection] = useState(false);

  useEffect(() => {
    const networkNavigator = navigator as NavigatorWithNetworkInformation;
    const connection =
      networkNavigator.connection ??
      networkNavigator.mozConnection ??
      networkNavigator.webkitConnection;

    if (!connection) return;

    const checkConnection = () => {
      // Check effective connection type
      const effectiveType = connection.effectiveType;
      const slowTypes = ['slow-2g', '2g'];
      setIsSlowConnection(slowTypes.includes(effectiveType ?? ''));
    };

    checkConnection();
    connection.addEventListener('change', checkConnection);

    return () => {
      connection.removeEventListener('change', checkConnection);
    };
  }, []);

  return isSlowConnection;
}

export default useNetworkStatus;
