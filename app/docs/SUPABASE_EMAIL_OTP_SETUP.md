# Supabase email OTP setup

This repository contains the two email templates required for a six-digit email-code flow:

- `supabase/templates/magic_link.html` → Supabase Dashboard > Authentication > Email Templates > Magic link or OTP
- `supabase/templates/confirmation.html` → Supabase Dashboard > Authentication > Email Templates > Confirm sign up

## Apply the templates to the hosted project

For project `xijqpcpsalqgnwbqvpho`:

1. Open the [Magic link or OTP template](https://supabase.com/dashboard/project/xijqpcpsalqgnwbqvpho/auth/templates).
2. Copy the complete contents of `app/supabase/templates/magic_link.html` into the template body. Keep `{{ .Token }}` unchanged.
3. Open the Confirm sign up template in the same page and paste `app/supabase/templates/confirmation.html`. Keep `{{ .Token }}` unchanged.
4. Save both templates.

The second template matters because Supabase uses Confirm sign up for new or unconfirmed email addresses when email confirmation is enabled. Updating only Magic link or OTP does not guarantee that every user receives a numeric code.

## Configure custom SMTP

Supabase's built-in email service is intended for limited testing and is not a production email-delivery configuration. Configure a custom SMTP provider in:

[Supabase Auth SMTP settings](https://supabase.com/dashboard/project/xijqpcpsalqgnwbqvpho/auth/settings)

Use a provider account and sender domain controlled by Mobile Morocco. Suggested sender identity:

- Sender name: `Mobile Morocco`
- Sender email: `info@mobilemorocco.com`

Enter the SMTP host, port, username, and password supplied by the chosen email provider directly in the Supabase Dashboard. Do not commit SMTP credentials, API keys, or DNS verification secrets to GitHub or paste them into chat.

Before enabling this flow for production users:

1. Verify the sender domain with the SMTP provider and publish the exact SPF/DKIM records it supplies.
2. Save the SMTP settings in Supabase.
3. Save both OTP templates above.
4. Send a code to an existing, confirmed test account and verify it in the login page.
5. Test a new/unconfirmed test account to confirm the signup template also sends a code.
6. Confirm password login and the existing registration flow still work.

## Important

The application code uses `shouldCreateUser: false` for the login-code request, so this login method must not create a new account. Registration remains a separate flow.

These files are source-controlled templates; adding them to GitHub does not automatically change the hosted Supabase Dashboard settings. SMTP credentials and template publishing still need to be saved in the Supabase project itself.
