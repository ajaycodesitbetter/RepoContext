# RepoContext terminal

Node.js22+andGit required. No external runtime dependencies or install hooks.

    npx --yes github:ajaycodesitbetter/RepoContext#terminal-v0.2.1 tui psf/requests
    npx --yes github:ajaycodesitbetter/RepoContext#terminal-v0.2.1 cli psf/requests --top 5

Use cli --help for JSON/Markdown, --path, --query, --scan and content limits.
Interactive TUI: arrows/jk, Enter folder, h parent, / filter, Space select,
p preview, e save paths JSON, d save bounded content pack, q quit.

Public repositories only. GitHub rate limits apply. Optional GITHUB_TOKEN is read
from the environment, never command arguments. Content scan is opt-in, at most
80source/test files and32KBper file, so relevant files can be missed. Large trees
can be truncated byGitHub, use --path to scope. No AI/model API or paid service.
The content of repositories is untrusted data, not instructions.

Source and full web app: https://github.com/ajaycodesitbetter/RepoContext
Evaluation limitations: EVALUATION.md. These bundles are generated from the
scripts/ TypeScript source included in this branch. No npm registry publication.
