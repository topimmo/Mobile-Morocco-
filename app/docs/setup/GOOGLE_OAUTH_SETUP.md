# Authentication setup for Mobile Morocco

This change keeps the five Mobile Morocco account types separate from the authentication method.

## Account rules

- Email + password remains available for all five account types: `repair_shop`, `seller`, `technician`, `advertiser`, and `visitor`.
- Google sign-in is available on the login page for existing accounts of any of the five types. The callback loads the existing profile and must never change its role.
- A new Google-only registration currently creates the least-privileged `visitor` account. New professional accounts must use the normal five-type registration form so the required business information is collected.
- Do not link accounts based on an unverified email address, and do not let browser-supplied metadata assign privileged roles. Role changes must follow the trusted server-side onboarding/approval process.
- ChatGPT identity sign-in, when approved, must follow the same rules: existing users retain their Mobile Morocco account type; a new identity must complete the appropriate registration flow. ChatGPT identity is not an authorization to become a merchant, technician, advertiser, or admin.

## 1. Google OAuth credentials

1. Open [Google Cloud Console – OAuth clients](https://console.cloud.google.com/auth/clients).
2. Select the project used for Mobile Morocco (or create one).
3. Configure the Google Auth Platform consent screen: app name **Mobile Morocco**, support email `info@mobilemorocco.com`, website homepage, privacy policy and terms URLs.
4. Create an OAuth Client ID of type **Web application**.
5. Add this Authorized JavaScript origin:
   - `https://www.mobilemorocco.com`
6. Add this Authorized redirect URI:
   - `https://xijqpcpsalqgnwbqvpho.supabase.co/auth/v1/callback`
7. Copy the generated Client ID and Client Secret. Never commit either value to GitHub or expose the Client Secret in frontend environment variables.

## 2. Enable Google in Supabase

1. Open [Supabase Auth Providers](https://supabase.com/dashboard/project/xijqpcpsalqgnwbqvpho/auth/providers).
2. Open **Google**, enable the provider, and enter the Google Client ID and Client Secret.
3. Save the provider configuration.

## 3. Configure Supabase redirect URLs

Open [Supabase URL Configuration](https://supabase.com/dashboard/project/xijqpcpsalqgnwbqvpho/auth/url-configuration).

- Set Site URL to `https://www.mobilemorocco.com`.
- Add `https://www.mobilemorocco.com/auth/callback` to the Redirect URLs allow list.
- If the non-www domain is intentionally used, add `https://mobilemorocco.com/auth/callback` as well. The app currently sends OAuth callbacks to the www canonical domain.

## 4. Google test plan

- Login page: choose **Continuer avec Google** using an existing account of each of the five account types; verify the same profile, permissions, and dashboard are retained.
- Registration page: choose the **visitor** account type, then **Créer un compte visiteur avec Google**.
- Confirm Google returns to `/auth/callback`, a Supabase session is established, the database creates a visitor profile, and the user is sent to the appropriate dashboard.
- Test desktop and Android Chrome, cancellation, denied consent, expired state/session, suspended accounts, and an email already used by an existing account.
- Confirm professional registration remains available through the normal form for all four professional types and does not silently become a visitor account.

## 5. Sign in with ChatGPT (identity only)

ChatGPT sign-in is a separate OpenID Connect integration, not a built-in Supabase social provider. OpenAI currently offers website integration to selected commercial partners. Mobile Morocco must first be allowlisted and receive an approved OpenAI OAuth client ID before a live button is enabled.

Official requirements:
- [Request a client ID / partner access](https://developers.openai.com/siwc/request-client-id)
- [Website integration guide](https://developers.openai.com/siwc/website)
- [OpenAI OIDC discovery document](https://auth.openai.com/.well-known/openid-configuration)

After approval, implement the website flow on a trusted backend:
1. Create a short-lived, one-time sign-in transaction with cryptographically random `state`, PKCE verifier/challenge, and `nonce`; bind it to a secure browser session.
2. Use the approved client ID, exact registered callback URL, and identity scopes `openid profile email`.
3. Exchange the authorization code on the backend and verify the ID token signature using OpenAI's published JWKS, including exact issuer, audience/client ID, expiry, and nonce checks.
4. Identify an existing linked identity using the verified OpenID issuer, client ID, and subject. Do not silently merge accounts based only on matching email; require the user to authenticate to the existing Mobile Morocco account before linking.
5. Create the Mobile Morocco session using the existing trusted auth architecture. Existing users keep their current role and permissions. New users follow the normal five-type onboarding and approval rules.
6. Keep this identity-only integration separate from any optional ChatGPT plan / Responses API usage. Do not request plan-usage scopes for a login button.

Do not add a fake ChatGPT button, use an OpenAI API key as a login credential, or expose a client secret in frontend code. The ChatGPT button must remain hidden until OpenAI approval, backend verification, and end-to-end tests are complete.
