import { supabase } from '@/lib/supabase/client';
import type { CustomerProfile, ImporterProfile, TechnicianProfile, UserType } from '@/models/User';
import type { Tables, TablesUpdate } from '@/types/supabase';
import type { User } from '@supabase/supabase-js';
import { getSiteUrl } from '@/config/env';
import { registerAccount } from '@/lib/supabase/registration';

// Role types matching the database constraint
export type UserRole = 'user' | 'agent' | 'merchant' | 'admin';

const isUserRole = (value: string): value is UserRole =>
  value === 'user' || value === 'agent' || value === 'merchant' || value === 'admin';

// Redirect paths constants
export const REDIRECT_PATHS = {
  ADMIN: '/admin',
  AGENT: '/agent',
  MERCHANT: '/merchant',
  USER: '/dashboard',
  ACCOUNT_SETUP: '/auth/select-account-type',
  LOGIN: '/auth/login',
} as const;

// Sign in result interface
export interface SignInResult {
  user: User | null;
  redirectPath: string;
  role: UserRole | null;
  error: string | null;
}

// User registration with profile creation
export const registerUser = async (
  email: string,
  password: string,
  userType: 'customer' | 'importer' | 'technician',
  userData: Partial<CustomerProfile | ImporterProfile | TechnicianProfile>
) => {
  try {
    const accountType = userType === 'technician' ? 'technician' : userType === 'importer' ? 'seller' : 'visitor';
    const { user, session } = await registerAccount({
      email,
      password,
      userType: accountType,
      fullName: [userData.firstName, userData.lastName].filter(Boolean).join(' '),
      phone: userData.phone || userData.phoneNumber,
      city: userData.city,
    });
    return { user, session, error: null };
  } catch (error) {
    return { user: null, error: error instanceof Error ? error.message : 'Registration failed' };
  }
};


/** Compatibility wrapper for older callers; profile provisioning is handled by
 * the auth.users trigger through the canonical registration service. */
export const unifiedUserRegistration = async (
  emailAddr: string,
  passwordStr: string,
  assignedRole: UserRole,
  profileMetadata?: { fullName?: string; phoneNumber?: string; cityName?: string }
) => {
  try {
    if (assignedRole === 'admin') {
      throw new Error('Administrative accounts cannot be created through public registration.');
    }
    const userType = assignedRole === 'agent' ? 'technician' : assignedRole === 'merchant' ? 'seller' : 'visitor';
    const { user, session } = await registerAccount({
      email: emailAddr, password: passwordStr, userType,
      fullName: profileMetadata?.fullName,
      phone: profileMetadata?.phoneNumber,
      city: profileMetadata?.cityName,
    });
    return { user, session, error: null };
  } catch (error) {
    return { user: null, session: null, error: error instanceof Error ? error.message : 'Registration failed' };
  }
};

// User login
export const loginUser = async (email: string, password: string) => {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      console.error('Login error:', error);
      return { user: null, error: error.message };
    }

    return { user: data.user, error: null };
  } catch (error) {
    console.error('Login error:', error);
    return { user: null, error: 'Login failed' };
  }
};

// Get current user
export const getCurrentUser = async () => {
  try {
    const { data: userData, error } = await supabase.auth.getUser();
    const user = userData?.user;
    
    if (error) {
      console.error('Get user error:', error);
      return { user: null, error: error.message };
    }

    return { user, error: null };
  } catch (error) {
    console.error('Get user error:', error);
    return { user: null, error: 'Failed to get user' };
  }
};

// Get user profile with type information
export const getUserProfile = async () => {
  try {
    const { user, error: userError } = await getCurrentUser();
    
    if (userError || !user) {
      return { profile: null, error: userError || 'User not found' };
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      console.error('Get profile error:', error);
      return { profile: null, error: error.message };
    }

    if (!data) {
      return { profile: null, error: 'Profile not found' };
    }

    // Map database fields to our model
    const profile = mapDatabaseProfileToModel(data);
    
    return { profile, error: null };
  } catch (error) {
    console.error('Get profile error:', error);
    return { profile: null, error: 'Failed to get profile' };
  }
};

// The generated profile row is the source of truth for the live database shape.
type ProfileRow = Tables<'profiles'>;
type ProfileUpdate = TablesUpdate<'profiles'>;
type LegacyProfile = (CustomerProfile | ImporterProfile | TechnicianProfile) & {
  userType: UserType;
};

const getLegacyUserType = (profile: ProfileRow): UserType => {
  if (profile.role === 'agent' || profile.user_type === 'technician') return 'technician';
  if (profile.role === 'merchant' || profile.user_type === 'seller' || profile.user_type === 'repair_shop') {
    return 'importer';
  }
  return 'customer';
};

const getSubscriptionType = (value: string | null): 'free' | 'standard' | 'professional' => {
  if (value === 'standard' || value === 'professional') return value;
  return 'free';
};

// Map only columns that exist in public.profiles. Legacy-only values are exposed
// as empty defaults for old screens; they are not represented as persisted data.
const mapDatabaseProfileToModel = (dbProfile: ProfileRow): LegacyProfile => {
  const fullName = (dbProfile.full_name ?? dbProfile.display_name ?? '').trim();
  const [firstName = '', ...lastNameParts] = fullName.split(/\\s+/).filter(Boolean);
  const userType = getLegacyUserType(dbProfile);
  const subscriptionType = getSubscriptionType(dbProfile.subscription_type);
  const baseProfile = {
    id: dbProfile.id,
    email: dbProfile.email ?? '',
    user_type: userType,
    userType,
    firstName,
    lastName: lastNameParts.join(' '),
    phone: dbProfile.phone ?? undefined,
    phoneNumber: dbProfile.phone ?? undefined,
    city: dbProfile.city ?? undefined,
    avatar_url: dbProfile.avatar_url ?? undefined,
    subscription_type: subscriptionType,
    is_verified: dbProfile.is_verified,
    created_at: dbProfile.created_at,
    updated_at: dbProfile.updated_at,
  };

  if (userType === 'technician') {
    return {
      ...baseProfile,
      user_type: 'technician',
      userType: 'technician',
      servicesOffered: [],
      specialties: [],
      availability: {},
      rating: 0,
      reviewCount: 0,
    };
  }

  if (userType === 'importer') {
    return {
      ...baseProfile,
      user_type: 'importer',
      userType: 'importer',
      store_name: dbProfile.shop_name ?? undefined,
      store_id: dbProfile.store_id ?? undefined,
      storeIds: dbProfile.store_id ? [dbProfile.store_id] : [],
      subscriptionTier: subscriptionType,
    };
  }

  return {
    ...baseProfile,
    user_type: 'customer',
    userType: 'customer',
    favoriteProducts: [],
    recentSearches: [],
    purchaseHistory: [],
    notificationPreferences: { email: true, inApp: true, whatsapp: false },
  };
};

// Update only profile fields backed by the live public.profiles schema.
// Privileged fields (role, user_type, verification and subscription) remain server-controlled.
const mapModelToDatabase = (
  profileData: Partial<CustomerProfile | ImporterProfile | TechnicianProfile>,
  currentProfile: ProfileRow
): { data: ProfileUpdate; unsupportedFields: string[] } => {
  const data: ProfileUpdate = {};
  const supportedFields = new Set([
    'firstName', 'lastName', 'phone', 'phoneNumber', 'city', 'avatar_url', 'store_name',
  ]);
  const unsupportedFields = Object.keys(profileData).filter((field) => !supportedFields.has(field));

  if (profileData.firstName !== undefined || profileData.lastName !== undefined) {
    const currentName = (currentProfile.full_name ?? currentProfile.display_name ?? '').trim();
    const [currentFirstName = '', ...currentLastNameParts] = currentName.split(/\\s+/).filter(Boolean);
    const firstName = profileData.firstName ?? currentFirstName;
    const lastName = profileData.lastName ?? currentLastNameParts.join(' ');
    data.full_name = [firstName, lastName].filter(Boolean).join(' ').trim();
  }

  if (profileData.phone !== undefined || profileData.phoneNumber !== undefined) {
    data.phone = profileData.phoneNumber ?? profileData.phone ?? null;
  }
  if (profileData.city !== undefined) data.city = profileData.city ?? null;
  if (profileData.avatar_url !== undefined) data.avatar_url = profileData.avatar_url ?? null;
  if ('store_name' in profileData && profileData.store_name !== undefined) {
    data.shop_name = profileData.store_name ?? null;
  }

  return { data, unsupportedFields };
};

// Update user profile
export const updateUserProfile = async (profileData: Partial<CustomerProfile | ImporterProfile | TechnicianProfile>) => {
  try {
    const { user, error: userError } = await getCurrentUser();

    if (userError || !user) {
      return { success: false, error: userError || 'User not found' };
    }

    const { data: currentProfile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError || !currentProfile) {
      return { success: false, error: profileError?.message || 'Profile not found' };
    }

    const { data: dbProfileData, unsupportedFields } = mapModelToDatabase(profileData, currentProfile);
    if (unsupportedFields.length > 0) {
      return {
        success: false,
        error: `These profile fields are not supported by the current database schema: ${unsupportedFields.join(', ')}`,
      };
    }

    if (Object.keys(dbProfileData).length === 0) {
      return { success: true, error: null };
    }

    const { error } = await supabase
      .from('profiles')
      .update(dbProfileData)
      .eq('id', user.id);

    if (error) {
      console.error('Update profile error:', error);
      return { success: false, error: error.message };
    }

    return { success: true, error: null };
  } catch (error: unknown) {
    console.error('Update profile error:', error instanceof Error ? error.message : 'Unknown error');
    return { success: false, error: error instanceof Error ? error.message : 'Failed to update profile' };
  }
};

// Sign out user
export const signOutUser = async () => {
  try {
    const { error } = await supabase.auth.signOut();
    
    if (error) {
      console.error('Sign out error:', error);
      return { success: false, error: error.message };
    }
    
    return { success: true, error: null };
  } catch (error) {
    console.error('Sign out error:', error);
    return { success: false, error: 'Failed to sign out' };
  }
};

// Password reset request
export const requestPasswordReset = async (email: string) => {
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    
    if (error) {
      console.error('Password reset request error:', error);
      return { success: false, error: error.message };
    }
    
    return { success: true, error: null };
  } catch (error) {
    console.error('Password reset request error:', error);
    return { success: false, error: 'Failed to request password reset' };
  }
};

// Update password
export const updatePassword = async (newPassword: string) => {
  try {
    const { error } = await supabase.auth.updateUser({
      password: newPassword
    });
    
    if (error) {
      console.error('Update password error:', error);
      return { success: false, error: error.message };
    }
    
    return { success: true, error: null };
  } catch (error) {
    console.error('Update password error:', error);
    return { success: false, error: 'Failed to update password' };
  }
};

// Verify email
export const verifyEmail = async (token: string) => {
  try {
    // This is handled automatically by Supabase when the user clicks the verification link
    // This function is just a placeholder for any additional logic you might want to add
    return { success: true, error: null };
  } catch (error) {
    console.error('Email verification error:', error);
    return { success: false, error: 'Failed to verify email' };
  }
};

// ============================================
// NEW ROLE-BASED AUTHENTICATION FUNCTIONS
// ============================================

/**
 * Sign up a new user with a specific role
 * The role is saved to user metadata and automatically copied to profiles table via database trigger
 */
export const signUpWithRole = async (
  email: string,
  password: string,
  role: UserRole,
  fullName?: string,
  phone?: string,
  city?: string
) => {
  try {
    if (role === 'admin') {
      throw new Error('Administrative accounts cannot be created through public registration.');
    }
    const userType = role === 'agent' ? 'technician' : role === 'merchant' ? 'seller' : 'visitor';
    const { user } = await registerAccount({
      email, password, userType, fullName, phone, city,
    });
    return { user, error: null };
  } catch (error) {
    return { user: null, error: error instanceof Error ? error.message : 'Registration failed' };
  }
};

/**
 * Get the role of the current user from the profiles table
 * This is the single source of truth for user roles
 * Handles edge cases: missing profiles, duplicate profiles, network errors
 */
export const getUserRole = async (userId?: string): Promise<{ role: UserRole | null; error: string | null }> => {
  try {
    let targetUserId = userId;
    
    // If no userId provided, get current user
    if (!targetUserId) {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) {
        console.error('🔴 getUserRole: No authenticated user found');
        return { role: null, error: userError?.message || 'No user found' };
      }
      targetUserId = userData.user.id;
    }

    // Fetch role from profiles table - use limit(2) to detect duplicates
    // count: 'exact' gives us the total count to detect if more than 2 duplicates exist
    const { data, error, count } = await supabase
      .from('profiles')
      .select('role, id, updated_at', { count: 'exact' })
      .eq('id', targetUserId)
      .order('updated_at', { ascending: false })
      .limit(2);

    if (error) {
      // Database/network errors
      const errorCode = error.code;
      
      if (errorCode?.includes('permission') || errorCode?.includes('RLS')) {
        // RLS policy issue
        console.error('🔴 getUserRole: Permission denied (RLS):', error);
        return { role: null, error: 'PERMISSION_DENIED' };
      } else {
        // Other database/network errors
        console.error('🔴 getUserRole: Database error:', {
          code: errorCode,
          message: error.message,
          details: error.details,
        });
        return { role: null, error: 'DATABASE_ERROR' };
      }
    }

    // Check for no results (empty array)
    if (!data || data.length === 0) {
      console.warn('⚠️ getUserRole: Profile not found for user:', targetUserId);
      return { role: null, error: 'PROFILE_NOT_FOUND' };
    }

    // Check for duplicate profiles using count (more reliable than data.length)
    // If count > 1, we have duplicates regardless of how many rows were returned
    if (count && count > 1) {
      console.error('🔴 getUserRole: DUPLICATE PROFILES DETECTED for user:', targetUserId, {
        totalCount: count,
        returnedRows: data.length,
        profiles: data.map(p => ({ id: p.id, role: p.role, updated_at: p.updated_at })),
      });
      // Return error to surface this data integrity issue
      return { 
        role: null, 
        error: 'DUPLICATE_PROFILES'
      };
    }

    // Single profile found - normal case
    const profile = data[0];
    if (!profile.role) {
      console.warn('⚠️ getUserRole: Profile exists but role is null/undefined for user:', targetUserId);
      return { role: null, error: 'ROLE_NOT_SET' };
    }

    console.log('✅ getUserRole: Role fetched successfully:', {
      userId: targetUserId,
      role: profile.role,
    });

    if (!isUserRole(profile.role)) {
      console.warn('⚠️ getUserRole: Unsupported profile role for user:', targetUserId);
      return { role: null, error: 'ROLE_NOT_SET' };
    }

    return { role: profile.role, error: null };
  } catch (error: unknown) {
    console.error('🔴 getUserRole: Unexpected error:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      name: error instanceof Error ? error.name : 'UnknownError',
      userId,
    });
    return { role: null, error: 'UNEXPECTED_ERROR' };
  }
};

/**
 * Sign in and determine redirect path based on user role
 * Returns the user and the appropriate redirect path
 */
export const signInAndRedirect = async (
  email: string,
  password: string
): Promise<SignInResult> => {
  try {
    console.log('🔵 Starting sign in process for:', email);
    
    // Step 1: Sign in with password
    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError) {
      // Enhanced error logging for debugging
      console.error('🔴 Sign in error details:', {
        message: signInError.message,
        status: signInError.status,
        code: signInError.code,
      });
      
      // Provide user-friendly error messages based on error code or message
      let userMessage = signInError.message;
      const errorCode = signInError.code;
      
      // Check error code first (more reliable)
      if (errorCode === 'invalid_credentials') {
        userMessage = 'Invalid email or password. Please check your credentials and try again.';
      } else if (errorCode === 'email_not_confirmed') {
        userMessage = 'Please verify your email address before logging in. Check your inbox for the confirmation email.';
      } 
      // Fallback to message matching
      else if (signInError.message?.toLowerCase().includes('invalid login credentials')) {
        userMessage = 'Invalid email or password. Please check your credentials and try again.';
      } else if (signInError.message?.toLowerCase().includes('email not confirmed')) {
        userMessage = 'Please verify your email address before logging in. Check your inbox for the confirmation email.';
      }
      
      return { 
        user: null, 
        redirectPath: REDIRECT_PATHS.LOGIN, 
        role: null,
        error: userMessage 
      };
    }

    if (!data.user) {
      console.error('🔴 Sign in failed: No user returned from Supabase');
      return { 
        user: null, 
        redirectPath: REDIRECT_PATHS.LOGIN,
        role: null, 
        error: 'Login failed' 
      };
    }

    // Step 2: Verify session was created successfully
    console.log('✅ Authentication successful, verifying session...');
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    
    if (sessionError) {
      console.error('🔴 Session verification error:', sessionError);
      return {
        user: null,
        redirectPath: REDIRECT_PATHS.LOGIN,
        role: null,
        error: 'Failed to verify session. Please try logging in again.',
      };
    }
    
    if (!sessionData.session) {
      console.error('🔴 No session found after login');
      return {
        user: null,
        redirectPath: REDIRECT_PATHS.LOGIN,
        role: null,
        error: 'Session was not created. Please try logging in again.',
      };
    }
    
    console.log('✅ Session verified:', {
      userId: sessionData.session.user.id,
      expiresAt: sessionData.session.expires_at,
    });

    // Step 3: Get user ID
    const userId = data.user.id;
    console.log('🔵 Fetching user role for:', userId);

    // Step 4: Fetch role from profiles table
    const { role, error: roleError } = await getUserRole(userId);

    if (roleError || !role) {
      // Provide specific error messages based on error type
      let errorMessage = 'Unable to fetch your profile. Please try again.';
      let redirectPath: string = REDIRECT_PATHS.LOGIN;

      if (roleError === 'PROFILE_NOT_FOUND') {
        console.warn('⚠️ signInAndRedirect: Profile not found, redirecting to account setup');
        errorMessage = 'Profile not found. Please complete your account setup.';
        redirectPath = REDIRECT_PATHS.ACCOUNT_SETUP;
      } else if (roleError === 'DUPLICATE_PROFILES') {
        console.error('🔴 signInAndRedirect: Duplicate profiles detected, contact support');
        errorMessage = 'Multiple profiles detected for your account. Please contact support.';
        redirectPath = REDIRECT_PATHS.LOGIN;
      } else if (roleError === 'ROLE_NOT_SET') {
        console.warn('⚠️ signInAndRedirect: Role not set, redirecting to account setup');
        errorMessage = 'Account role not configured. Please complete your account setup.';
        redirectPath = REDIRECT_PATHS.ACCOUNT_SETUP;
      } else if (roleError === 'PERMISSION_DENIED') {
        console.error('🔴 signInAndRedirect: Permission denied (RLS)');
        errorMessage = 'Unable to access your profile. Please contact support if this persists.';
        redirectPath = REDIRECT_PATHS.LOGIN;
      } else if (roleError === 'DATABASE_ERROR' || roleError === 'UNEXPECTED_ERROR') {
        console.error('🔴 signInAndRedirect: Database/network error');
        errorMessage = 'A technical error occurred. Please check your connection and try again.';
        redirectPath = REDIRECT_PATHS.LOGIN;
      } else {
        console.error('🔴 signInAndRedirect: Unknown error:', roleError);
      }

      return {
        user: data.user,
        redirectPath,
        role: null,
        error: errorMessage,
      };
    }

    // Step 5: Determine redirect path based on role
    let redirectPath: string;
    switch (role) {
      case 'admin':
        redirectPath = REDIRECT_PATHS.ADMIN;
        break;
      case 'agent':
        redirectPath = REDIRECT_PATHS.AGENT;
        break;
      case 'merchant':
        redirectPath = REDIRECT_PATHS.MERCHANT;
        break;
      case 'user':
      default:
        redirectPath = REDIRECT_PATHS.USER;
        break;
    }

    console.log('✅ Sign in successful:', {
      userId: data.user.id,
      email: data.user.email,
      role,
      redirectPath,
    });

    return {
      user: data.user,
      redirectPath,
      role,
      error: null,
    };
  } catch (error: unknown) {
    // Keep the login response stable while safely handling unknown thrown values.
    const errorMessage = error instanceof Error ? error.message : null;
    console.error('🔴 Sign in and redirect error (catch):', {
      message: errorMessage,
      name: error instanceof Error ? error.name : 'UnknownError',
      stack: error instanceof Error ? error.stack : undefined,
    });
    
    // Ensure we always return a proper error response
    return {
      user: null,
      redirectPath: REDIRECT_PATHS.LOGIN,
      role: null,
      error: errorMessage || 'Login failed. Please check your connection and try again.',
    };
  }
};

/**
 * Resend confirmation email for a user
 * This can be used when users didn't receive the initial confirmation email
 */
export const resendConfirmationEmail = async (email: string): Promise<{ success: boolean; error: string | null }> => {
  try {
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
      return { 
        success: false, 
        error: 'Please provide a valid email address' 
      };
    }

    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: {
        emailRedirectTo: `${getSiteUrl()}/auth/callback`,
      },
    });

    if (error) {
      console.error('Resend confirmation email error:', error);
      return { 
        success: false, 
        error: error.message || 'Failed to resend confirmation email' 
      };
    }

    console.log('Confirmation email resent successfully to:', email);
    return { success: true, error: null };
  } catch (error: unknown) {
    console.error('Resend confirmation email error (catch):', error instanceof Error ? error.message : 'Unknown error');
    return { 
      success: false, 
      error: 'Failed to resend confirmation email. Please try again.' 
    };
  }
};

/**
 * Ensure a profile exists for the authenticated user
 * If the profile doesn't exist, create a minimal profile row
 * This prevents "Profile not found" errors after authentication
 */
export const ensureProfileExists = async (user: User): Promise<{ success: boolean; error: string | null }> => {
  try {
    // Check if profile already exists
    const { data: existingProfile, error: selectError } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', user.id)
      .maybeSingle();

    // Profile exists, nothing to do
    if (existingProfile && !selectError) {
      console.log('Profile already exists for user:', user.id);
      return { success: true, error: null };
    }

    // If error is not "no rows", something went wrong
    if (selectError && selectError.code !== 'PGRST116') {
      console.error('Error checking profile existence:', selectError);
      return { success: false, error: selectError.message };
    }

    // The database trigger owns profile creation. Never attempt a client-side
    // insert here: it bypasses the canonical metadata mapping and can create
    // partial rows with legacy columns/roles.
    return {
      success: false,
      error: 'Profile is missing. Please contact support so it can be repaired securely.',
    };
  } catch (error: unknown) {
    console.error('Error in ensureProfileExists:', error instanceof Error ? error.message : 'Unknown error');
    return { success: false, error: error instanceof Error ? error.message : 'Failed to ensure profile exists' };
  }
};