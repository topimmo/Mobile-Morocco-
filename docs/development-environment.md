# Mobile Morocco development environment

## Target environment

The supported cloud development environment is GitHub Codespaces, using the repository's existing Node.js 24 and pnpm workspace setup.

## First-time setup

1. Open the repository on GitHub and choose **Code → Codespaces → Create codespace on main**.
2. Wait for the Dev Container to finish. It enables Corepack and installs dependencies with the committed pnpm lockfile.
3. Open the VS Code MCP configuration when prompted. The repository configures:
   - Context7 over its hosted MCP endpoint for current library documentation.
   - Playwright MCP through npx for browser-based UI testing.
4. Install Spec Kit in the Codespace with uv, following the official installation guide:
   `uv tool install specify-cli`
5. Verify the CLI with `specify version`. Initialize Spec Kit only when starting the first tracked specification, and review generated files before committing them.

## Safe operating rules

- Do not run database push, migration, seed, or reset commands as part of environment setup.
- Do not copy production secrets into repository files or commit environment files.
- Use preview/development credentials for local testing. Keep production credentials in the existing secret manager.
- Do not change Vercel project settings, domains, Supabase settings, or production deployments as part of this environment migration.
- Keep the existing Replit configuration until the Codespaces environment and application workflows have been verified. Replit-specific packages and scripts must be audited separately before removal.
- Run the existing project checks from the repository root. The root package scripts currently include `pnpm run typecheck` and `pnpm run build`; use only workspace scripts that are present in the checked-out revision.

## Official references

- [GitHub Codespaces: configure a dev container](https://docs.github.com/en/codespaces/setting-up-your-project-for-codespaces/adding-a-dev-container-configuration)
- [Context7 MCP client setup](https://context7.com/docs/resources/all-clients)
- [Playwright MCP installation](https://playwright.dev/mcp/installation)
- [Spec Kit installation](https://github.com/github/spec-kit/blob/main/docs/installation.md)
