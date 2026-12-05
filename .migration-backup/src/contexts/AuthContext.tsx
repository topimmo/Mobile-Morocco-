import { createContext, useContext, useState, useEffect, ReactNode, useMemo, useCallback } from 'react';
import { supabase } from '@/lib/supabase/client';
import type { AuthUser } from '@/lib/supabase/auth';
import { getSiteUrl } from '@/config/env';

interface SignUpMetadata {
  user_type?: 'repair_shop' | 'seller' | 'technician' | 'advertiser' | 'visitor';
  phone?: string;
  city?: string;
  shop_name?: string;
  whatsapp?: string;
  description?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<AuthUser>;
  signUp: (email: string, password: string, fullName?: string, metadata?: SignUpMetadata) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AUTH_HYDRATION_TIMEOUT_MS = 10000;

function withAuthTimeout<T>(operation: PromiseLike<T>, message: string): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    Promise.resolve(operation),
    new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error(message)), AUTH_HYDRATION_TIMEOUT_MS);
    }),
  ]).finally(() => {
    if (timeoutId) clearTimeout(timeoutId);
  });
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check for existing session
    const checkSession = async () => {
      let authenticatedUser: { id: string; email?: string | null } | null = null;

      try {
        const { data: { user: authUser }, error: authError } = await withAuthTimeout(
          supabase.auth.getUser(),
          'La vérification de votre session prend trop de temps.'
        );
        if (authError) throw authError;

        if (authUser) {
          authenticatedUser = { id: authUser.id, email: authUser.email };

          // Fetch profile with duplicate detection. A slow profile query must not
          // leave the whole application behind its initial loading screen.
          const { data: profiles, error, count } = await withAuthTimeout(
            supabase
              .from('profiles')
              .select('*', { count: 'exact' })
              .eq('id', authUser.id)
              .order('updated_at', { ascending: false })
              .limit(2),
            'Le chargement de votre profil prend trop de temps.'
          );

          // Handle errors
          if (error) {
            console.error('🔴 AuthContext: Error fetching profile:', error);
            // Set user without profile
            setUser({
              id: authUser.id,
              email: authUser.email || null,
              profile: null,
            });
          } else if (!profiles || profiles.length === 0) {
            // No profile found (empty array, not an error)
            console.warn('⚠️ AuthContext: No profile found for user:', authUser.id);
            setUser({
              id: authUser.id,
              email: authUser.email || null,
              profile: null,
            });
          } else if (profiles[0]?.is_active === false) {
            // Suspended accounts must not keep an authenticated application session.
            await supabase.auth.signOut();
            setUser(null);
          } else if (count && count > 1) {
            // Multiple profiles found - data integrity issue
            console.error('🔴 AuthContext: DUPLICATE PROFILES for user:', authUser.id, {
              totalCount: count,
              returnedRows: profiles.length,
            });
            console.warn('⚠️ AuthContext: Using most recent profile');
            setUser({
              id: authUser.id,
              email: authUser.email || null,
              profile: profiles[0], // Most recent (ordered by updated_at desc)
            });
          } else {
            // Single profile found - normal case
            setUser({
              id: authUser.id,
              email: authUser.email || null,
              profile: profiles[0],
            });
          }
        }
      } catch (error) {
        console.error('🔴 AuthContext: Error checking session:', error);
        // Preserve the authenticated identity if only the profile request timed
        // out. The missing profile grants no elevated privileges; a later
        // refreshProfile() can hydrate it once the connection recovers.
        if (authenticatedUser) {
          setUser({
            id: authenticatedUser.id,
            email: authenticatedUser.email || null,
            profile: null,
          });
        }
      } finally {
        setLoading(false);
      }
    };

    checkSession();

    // Listen for auth changes
    // IMPORTANT: Supabase auth callbacks run while its internal auth lock is held.
    // Never await another Supabase request inside this callback: doing so can deadlock
    // sign-in on mobile browsers. New SIGNED_IN sessions are hydrated asynchronously.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (import.meta.env.DEV) {
          console.log('🔐 Auth state changed:', event, { hasSession: !!session });
        }

        if (session?.user) {
          const sessionUser = session.user;
          setUser((currentUser) => (
            currentUser?.id === sessionUser.id
              ? currentUser
              : {
                  id: sessionUser.id,
                  email: sessionUser.email || null,
                  profile: null,
                }
          ));

          // A sign-up can create an authenticated session without passing through
          // AuthContext.signIn(). Also recheck suspension when a token is refreshed.
          if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
            setTimeout(() => {
              void (async () => {
                try {
                  const { data: profile, error } = await supabase
                    .from('profiles')
                    .select('*')
                    .eq('id', sessionUser.id)
                    .maybeSingle();
                  if (error) throw error;
                  if (profile?.is_active === false) {
                    await supabase.auth.signOut();
                    setUser(null);
                    return;
                  }
                  setUser(currentUser => currentUser?.id === sessionUser.id
                    ? { ...currentUser, profile }
                    : currentUser);
                } catch (error) {
                  console.error('Unable to hydrate signed-in profile:', error);
                }
              })();
            }, 0);
          }
        } else {
          setUser(null);
          setLoading(false);
        }
        // Keep the initial auth check in control of the loading state.
        // Publishing a session with profile=null here can redirect a valid user
        // away from /dashboard before checkSession() has loaded their profile.
      }
    );

    // Monitor session expiration and refresh tokens proactively
    const sessionCheckInterval = setInterval(async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        
        if (session) {
          const expiresAt = session.expires_at;
          const now = Math.floor(Date.now() / 1000);
          const timeUntilExpiry = expiresAt ? expiresAt - now : 0;
          
          // Refresh token if it expires in less than 5 minutes
          if (timeUntilExpiry < 300 && timeUntilExpiry > 0) {
            if (import.meta.env.DEV) console.log('🔄 Token expiring soon, refreshing session...');
            const { error } = await supabase.auth.refreshSession();
            
            if (error) {
              console.error('❌ Failed to refresh session:', error);
            } else {
              if (import.meta.env.DEV) console.log('✅ Session refreshed successfully');
            }
          }
        }
      } catch (error) {
        console.error('❌ Error checking session:', error);
      }
    }, 60000); // Check every minute

    return () => {
      subscription?.unsubscribe();
      clearInterval(sessionCheckInterval);
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (!data.user) throw new Error('La connexion a échoué. Veuillez réessayer.');

    // Fetch the profile after signInWithPassword has released the Supabase auth lock.
    // A bounded timeout prevents the form from remaining in a permanent loading state.
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      const profileRequest = supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .order('updated_at', { ascending: false })
        .limit(2);
      const result = await Promise.race([
        profileRequest,
        new Promise<never>((_, reject) => {
          timeoutId = setTimeout(
            () => reject(new Error('Le chargement du profil prend trop de temps. Vérifiez votre connexion puis réessayez.')),
            10000
          );
        }),
      ]);
      if (result.error) throw result.error;

      const profile = result.data?.[0] ?? null;
      if (profile?.is_active === false) {
        await supabase.auth.signOut();
        setUser(null);
        throw new Error('Ce compte a été suspendu. Contactez le support pour obtenir de l’aide.');
      }

      const authenticatedUser: AuthUser = {
        id: data.user.id,
        email: data.user.email || null,
        profile,
      };
      setUser(authenticatedUser);
      setLoading(false);
      return authenticatedUser;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName?: string, metadata?: SignUpMetadata) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { 
        data: { 
          full_name: fullName,
          user_type: metadata?.user_type || 'visitor',
          phone: metadata?.phone,
          city: metadata?.city,
          shop_name: metadata?.shop_name,
          whatsapp: metadata?.whatsapp,
          description: metadata?.description
        },
        emailRedirectTo: `${getSiteUrl()}/login`
      },
    });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setUser(null);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${getSiteUrl()}/auth/reset-password`,
    });
    if (error) throw error;
  }, []);

  const refreshProfile = useCallback(async () => {
    const userId = user?.id;
    if (!userId) return;
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw error;
    setUser(current => current?.id === userId ? { ...current, profile: data } : current);
  }, [user?.id]);

  const value = useMemo(
    () => ({ user, loading, signIn, signUp, signOut, resetPassword, refreshProfile }),
    [user, loading, signIn, signUp, signOut, resetPassword, refreshProfile]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
