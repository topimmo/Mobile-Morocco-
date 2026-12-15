# Mobile Morocco — Passwordless Email OTP setup

The web application uses a six-digit email OTP for registration and login. Users do not need to create or remember a password.

## Supabase Auth email templates (required)

Open **Authentication → Email Templates** in the Supabase Dashboard.

Configure both **Confirm signup** and **Magic Link** templates to display the six-digit token. For OTP delivery, each template must contain `{{ .Token }}` rather than only `{{ .ConfirmationURL }}`.

### Confirm signup

Subject: `Your Mobile Morocco verification code: {{ .Token }}`

HTML:
```html
<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#172B3A">
  <h2>Welcome to Mobile Morocco</h2>
  <p>Use this one-time code to verify your email address and finish creating your account:</p>
  <p style="font-size:32px;font-weight:700;letter-spacing:8px;color:#D65B2A">{{ .Token }}</p>
  <p>This code is for your use only. Do not share it with anyone.</p>
  <p>If you did not request this code, you can ignore this email.</p>
</div>
```

### Magic Link / OTP

Subject: `Your Mobile Morocco sign-in code: {{ .Token }}`

HTML:
```html
<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#172B3A">
  <h2>Sign in to Mobile Morocco</h2>
  <p>Enter this one-time code on the sign-in page:</p>
  <p style="font-size:32px;font-weight:700;letter-spacing:8px;color:#D65B2A">{{ .Token }}</p>
  <p>This code is for your use only. Do not share it with anyone.</p>
  <p>If you did not request this code, you can ignore this email.</p>
</div>
```

## SMTP delivery (required before public production use)

Supabase's built-in SMTP is intended for testing: it sends only to addresses belonging to the Supabase organization and is limited to 2 messages per hour. It is not suitable for public Mobile Morocco registration.

Configure a custom SMTP provider in **Authentication → Settings → SMTP Settings**. A provider with a free tier can be used initially, subject to its sending limits. Use an authenticated sender on the Mobile Morocco domain (for example, `info@mobilemorocco.com` only after provider verification). Publish the provider's SPF, DKIM and DMARC DNS records.

SMTP host, username and password are secrets. Enter them only in the Supabase Dashboard; never commit them to GitHub or put them in a `VITE_*` variable.

## Recommended Auth settings

- Keep email confirmation enabled.
- Set Site URL to the canonical production origin.
- Keep only required production, preview and local development redirect URLs.
- Set email OTP expiry to 10–15 minutes.
- Keep Supabase resend throttling enabled.
- Enable CAPTCHA before broad public launch if signup abuse becomes material.

## Profile and role preservation

Registration sends the selected account type and professional details as Supabase Auth user metadata. The existing `public.handle_new_user()` trigger creates the profile row. The live database trigger was inspected and validates:

- `repair_shop`
- `seller`
- `technician`
- `advertiser`
- `visitor`

The trigger maps technicians to the legacy `agent` role, repair shops and sellers to `merchant`, and the remaining account types to `user`. After OTP verification, the app reads the authoritative profile from `public.profiles`; it does not use editable Auth metadata for authorization.

Existing users keep their current Auth IDs and profile rows. They can log in with an OTP sent to the email already linked to their account; the website no longer asks them for their old password.

## Production verification checklist

1. Configure both OTP templates and custom SMTP.
2. Register one test account for each of the five account types.
3. Verify that each receives a six-digit code.
4. Confirm each profile retains its selected `user_type`, role mapping, phone and city.
5. Sign in with existing accounts and verify dashboard redirects.
6. Test invalid, expired, reused and rapidly resent codes.
7. Verify real inbox delivery and spam placement before production rollout.
