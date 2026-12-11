#!/usr/bin/env bash
set -euo pipefail

# Pinned upstream revision for reproducible installs.
REPO_URL="https://github.com/elementalsouls/Claude-BugHunter.git"
PINNED_COMMIT="3174adf992df1b790f3551b8a530888e38609a7b"
INSTALL_DIR="${CLAUDE_BUGHUNTER_DIR:-$HOME/.local/share/claude-bughunter}"

if ! command -v git >/dev/null 2>&1; then
  echo "git is required to install Claude-BugHunter." >&2
  exit 1
fi

mkdir -p "$(dirname "$INSTALL_DIR")"

if [ -e "$INSTALL_DIR" ] && [ ! -d "$INSTALL_DIR/.git" ]; then
  echo "Install path exists but is not a Git checkout: $INSTALL_DIR" >&2
  echo "Choose another CLAUDE_BUGHUNTER_DIR or move that path first." >&2
  exit 1
fi

if [ ! -d "$INSTALL_DIR/.git" ]; then
  git clone --filter=blob:none "$REPO_URL" "$INSTALL_DIR"
fi

ACTUAL_REMOTE="$(git -C "$INSTALL_DIR" remote get-url origin)"
if [ "$ACTUAL_REMOTE" != "$REPO_URL" ]; then
  echo "Refusing to use an unexpected Git remote at $INSTALL_DIR" >&2
  exit 1
fi

if [ -n "$(git -C "$INSTALL_DIR" status --porcelain)" ]; then
  echo "Refusing to update a modified Claude-BugHunter checkout: $INSTALL_DIR" >&2
  echo "Move or clean local changes first, then rerun this installer." >&2
  exit 1
fi

git -C "$INSTALL_DIR" fetch --depth=1 origin "$PINNED_COMMIT"
git -C "$INSTALL_DIR" checkout --detach "$PINNED_COMMIT"

# Upstream installer copies the Agent Skills into ~/.agents/skills for Codex.
# --no-shell prevents changes to .bashrc/.zshrc.
bash "$INSTALL_DIR/scripts/install.sh" --agents --no-shell

echo
echo "Claude-BugHunter is installed from commit $PINNED_COMMIT."
echo "Skills are available under ~/.agents/skills and ~/.claude/skills."
