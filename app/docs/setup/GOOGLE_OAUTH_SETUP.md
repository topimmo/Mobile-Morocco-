# Google sign-in setup for Mobile Morocco

The application now exposes Google sign-in on the login page and Google visitor registration on the registration page. Professional account types (repair shop, seller, technician, advertiser) continue through the full registration form so their required business information is collected. New Google-only accounts default to the least-privileged `visitor` type through the existing database signup trigger.

## 1. Create Google OAuth credentials

1. Open [Google Cloud Console – OAuth clients](https://console.cloud.google.com/auth/clients).
2. Select the project used for Mobile Morocco (or create one).
3. Configure the Google Auth Platform consent screen: app name **Mobile Morocco**, support email `info@mobilemorocco.com`, the website homepage, privacy policy and terms URLs.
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

## 4. Test

- Login page: choose **Continuer avec Google**.
- Registration page: choose the **visitor** account type, then **Créer un compte visiteur avec Google**.
- Confirm Google returns to `/auth/callback`, a Supabase session is established, the database creates a visitor profile, and the user is sent to `/dashboard`.
- Test on desktop and Android Chrome.
- Professional account registration must continue using the normal form to capture the required business fields.

## About Sign in with ChatGPT / OpenAI

OpenAI now offers **Sign in with ChatGPT**, but it is currently limited to selected commercial partners and requires an approved OpenAI OAuth client ID, exact callback registration, and a backend OpenID Connect Authorization Code + PKCE flow that verifies the OpenAI ID token and creates the Mobile Morocco application session.

It is not a built-in Supabase social provider and cannot be enabled with an OpenAI API key. Do not add a nonfunctional button. To pursue it, request access through [OpenAI's Sign in with ChatGPT client-ID process](https://developers.openai.com/siwc/request-client-id). Once OpenAI approves the integration and provides the client registration, implement it as a separate server-side auth integration; do not place confidential credentials in frontend code.
