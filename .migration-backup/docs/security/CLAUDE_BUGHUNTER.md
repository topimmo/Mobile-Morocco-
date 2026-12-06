# Security tooling: Claude-BugHunter

This project uses the upstream [Claude-BugHunter](https://github.com/elementalsouls/Claude-BugHunter)
Agent Skills bundle as an optional developer-side security review aid.

## Install

From the repository root on a machine with Git and Bash:

\`\`\`bash
bash .migration-backup/scripts/install-claude-bughunter.sh
\`\`\`

The installer pins upstream commit \`3174adf992df1b790f3551b8a530888e38609a7b\`
(2026-12-06), then runs the upstream installer with \`--agents --no-shell\`.
This installs skills for Codex under \`~/.agents/skills\`; the upstream installer
also installs its Claude Code skill copy under \`~/.claude/skills\`. It does not
modify shell startup files and does not add the security bundle to the production
application bundle.

To update later, review the upstream changes and update the pinned commit in
\`install-claude-bughunter.sh\` deliberately. Do not pipe an unreviewed remote
script directly into a shell.

## Scope and safe use

Use these skills only against Mobile Morocco environments and accounts that the
project owner controls, or other systems with written authorization. Prefer
source review, RLS policy review, non-destructive tests, and isolated staging
data. Do not run broad scans, fuzzing, credential attacks, destructive tests, or
third-party target tests against production.

The tool bundle is a review aid, not proof that a system is secure. Validate
every finding manually and record evidence, affected role, impact, and regression
tests before changing production.

## Licensing and attribution

The upstream project is maintained by Sachin Sharma:
https://github.com/elementalsouls/Claude-BugHunter

The upstream code is MIT-licensed. Upstream skill content and documentation are
licensed under CC BY 4.0; retain attribution and the applicable license when
copying or redistributing that content. This repository installer downloads the
upstream project rather than vendoring its skill content.
