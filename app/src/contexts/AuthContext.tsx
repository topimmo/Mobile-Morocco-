import { createContext, useContext, useState, useEffect, ReactNode, useMemo, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase/client';
import { signInWithEmailOtp, verifyEmailOtp, type AuthUser } from '@/lib/supabase/auth';
import { getSiteUrl } from '@/config/env';
import { registerAccount } from '@/lib/supabase/registration';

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
  requestEmailOtp: (email: string) => Promise<void>;
  verifyEmailOtp: (email: string, token: string) => Promise<AuthUser>;
  signUp: (email: string, password: string, fullName?: string, metadata?: SignUpMetadata) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const authEventSequence = useRef(0);

  useEffect(() => {
    let mounted = true;
    const initialSequence = authEventSequence.current;

    // Restore the browser session from local auth storage, then fetch its profile.
    // getUser() makes an extra Auth-server round trip on every cold page load.
    const checkSession = async () => {
      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!mounted || authEventSequence.current !== initialSequence) return;

        const authUser = session?.user;
        if (authUser) {
          const { data: profile, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', authUser.id)
            .maybeSingle();

          if (!mounted || authEventSequence.current !== initialSequence) return;
          if (error) {
            console.error('AuthContext: Error fetching profile:', error);
            setUser({ id: authUser.id, email: authUser.email || null, profile: null });
          } else if (profile?.is_active === false) {
            setUser(null);
            void supabase.auth.signOut({ scope: 'local' }).catch(error => console.error('Suspended session cleanup failed:', error));
          } else {
            setUser({ id: authUser.id, email: authUser.email || null, profile: profile ?? null });
          }
        } else {
          setUser(null);
        }
      } catch (error) {
        if (mounted) console.error('AuthContext: Error checking session:', error);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void checkSession();

    // Listen for auth changes
    // IMPORTANT: Supabase auth callbacks run while its internal auth lock is held.
    // Never await another Supabase request inside this callback: doing so can deadlock
    // sign-in on mobile browsers. New SIGNED_IN sessions are hydrated asynchronously.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') authEventSequence.current += 1;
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
                    setUser(null);
                    void supabase.auth.signOut({ scope: 'local' }).catch(signOutError => console.error('Suspended session cleanup failed:', signOutError));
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
      mounted = false;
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

  const requestEmailOtp = useCallback(async (email: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) throw new Error('Veuillez saisir votre adresse email.');
    const { error } = await signInWithEmailOtp(normalizedEmail);
    if (error) throw error;
  }, []);

  const verifyEmailOtpCode = useCallback(async (email: string, token: string): Promise<AuthUser> => {
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedToken = token.trim();
    if (!normalizedEmail || !normalizedToken) throw new Error('Saisissez votre email et le code reçu.');
    const { data, error } = await verifyEmailOtp(normalizedEmail, normalizedToken);
    if (error) throw error;
    if (!data.user) throw new Error('La vérification du code n’a pas créé de session.');

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (profile?.is_active === false) {
      await supabase.auth.signOut();
      setUser(null);
      throw new Error('Ce compte a été suspendu. Contactez le support.');
    }

    const authenticatedUser: AuthUser = {
      id: data.user.id,
      email: data.user.email || null,
      profile: profile ?? null,
    };
    setUser(authenticatedUser);
    setLoading(false);
    return authenticatedUser;
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName?: string, metadata?: SignUpMetadata) => {
    await registerAccount({
      email,
      password,
      userType: metadata?.user_type || 'visitor',
      fullName,
      phone: metadata?.phone,
      city: metadata?.city,
      shopName: metadata?.shop_name,
      whatsapp: metadata?.whatsapp,
      description: metadata?.description,
    });
  }, []);

  const signOut = useCallback(async () => {
    // Clear the UI immediately. Local scope removes this browser session before
    // its best-effort server revocation, so navigation never waits on the network.
    setUser(null);
    void supabase.auth.signOut({ scope: 'local' }).then(({ error }) => {
      if (error) console.warn('Local sign-out completed; server revocation will retry on token expiry:', error);
    }).catch(error => console.error('Sign-out cleanup failed:', error));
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
    () => ({ user, loading, signIn, requestEmailOtp, verifyEmailOtp: verifyEmailOtpCode, signUp, signOut, resetPassword, refreshProfile }),
    [user, loading, signIn, requestEmailOtp, verifyEmailOtpCode, signUp, signOut, resetPassword, refreshProfile]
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
