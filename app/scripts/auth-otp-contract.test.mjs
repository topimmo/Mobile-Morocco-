import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('email OTP is restricted to existing accounts and verified with the email OTP type', () => {
  const auth = read('../src/lib/supabase/auth.ts');
  assert.match(auth, /signInWithOtp\s*\(/);
  assert.match(auth, /shouldCreateUser:\s*false/);
  assert.match(auth, /verifyOtp\s*\([\s\S]*?type:\s*'email'/);
});

test('login page exposes both password and email-code methods', () => {
  const page = read('../src/components/pages/LoginPage.tsx');
  const context = read('../src/contexts/AuthContext.tsx');
  assert.match(page, /Code par email/);
  assert.match(page, /requestEmailOtp\(formData\.email\)/);
  assert.match(page, /verifyEmailOtp\(formData\.email, otpCode\)/);
  assert.match(page, /autoComplete="one-time-code"/);
  assert.match(context, /profile\?\.is_active === false/);
});

test('new registration remains separate and uses the confirmation callback', () => {
  const registration = read('../src/lib/supabase/registration.ts');
  assert.match(registration, /supabase\.auth\.signUp\(/);
  assert.match(registration, /auth\/callback\?next=%2Fdashboard/);
  assert.match(registration, /details\.userType/);
});
