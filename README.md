<div align="center">
  <h1>RepoContext</h1>
  <p><strong>Read any GitHub repo, in seconds</strong></p>
  
  [![Website](https://img.shields.io/badge/Website-repocontext.ajaymathuriya.com-blue?style=for-the-badge)](https://repocontext.ajaymathuriya.com)
  <br />

  ![Next.js](https://img.shields.io/badge/next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white)
  ![TypeScript](https://img.shields.io/badge/typescript-%23007ACC.svg?style=flat-square&logo=typescript&logoColor=white)
  ![Tailwind CSS](https://img.shields.io/badge/tailwindcss-%2338B2AC.svg?style=flat-square&logo=tailwind-css&logoColor=white)
  ![Vercel](https://img.shields.io/badge/vercel-%23000000.svg?style=flat-square&logo=vercel&logoColor=white)
</div>

## What is RepoContext?
RepoContext converts public GitHub repositories (and private repositories through the web app with a GitHub token) into a structured brief. It uses deterministic, heuristic-based analysis to surface the file tree and rank the files most worth reading first. No AI processing, no signups, no agents.

## Features
1. **Public Repo Brief** — Paste any GitHub URL or owner/repo to get a structured brief including project type, metadata, health signals, dependency risk, and open issues/PRs.
2. **Onboarding Brief** — Get a recommended starting reading order with top files ranked by importance via heuristic-based analysis (no AI).
3. **Full File Tree** — Browse the complete repository tree with directory expansion, supporting up to 28k+ entries.
4. **File Preview** — Inline 16KB preview of any file. Press ESC or click ✕ to close.
5. **Single File Download** — Download any file in its original format with one click, without needing a ZIP.
6. **Bulk File Download** — Checkbox multi-select on file rows, featuring a floating "Download Selected (N)" toolbar and ZIP archive generation.
7. **Copy as Markdown** — Copy the entire repository brief to your clipboard as a single Markdown document.
8. **Export for LLM** — Generate and export structured context specifically formatted for tools like Claude Code, Cursor, ChatGPT, Gemini CLI, and OpenClaw.
9. **Quick Download** — One-click download of the complete brief.
10. **Private Repo Access** — Support for private repositories via Personal Access Token (PAT).
11. **Repository Health Layer** — Insights into activity status, review pressure, community breadth, and open issues/PRs previews.
12. **GitHub API Counter** — Live display of your remaining GitHub rate limit.

## Use Cases
- **Developers** evaluating open-source projects before deciding to use or contribute to them.
- **Engineers** preparing codebase context for LLMs (Claude Code, Cursor, ChatGPT, Gemini CLI, OpenClaw).
- **Students** exploring and understanding unfamiliar codebases.
- **Teams** onboarding new members to existing code repositories.

## Getting Started

### Prerequisites
- Node.js 22+
- pnpm
- GitHub PAT (Optional, for private repos and higher rate limits)

### Installation
Clone the repository and install dependencies:
```bash
git clone https://github.com/ajaycodesitbetter/RepoContext.git
cd RepoContext
pnpm install
```

### Environment Setup
Create a `.env.local` file in the root directory:
```bash
cp .env.example .env.local
```
Add your GitHub Personal Access Token (PAT) for expanded API limits:
```env
GITHUB_TOKEN=your_personal_access_token_here
```

### Running the Development Server
```bash
pnpm dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

## Tech Stack
| Category | Technology |
|---|---|
| **Framework** | Next.js 15 (App Router) |
| **Language** | TypeScript |
| **Styling** | Tailwind CSS v4 |
| **Hosting** | Vercel |

## Contributing
We welcome contributions! Please open an issue on the [GitHub repository](https://github.com/ajaycodesitbetter/RepoContext/issues) to discuss proposed changes before submitting a pull request.

## License
MIT License. See LICENSE.


## CLI source (also distributed through GitHub)

Requires Node.js 22+ and the project's installed dependencies. This command talks
read-only to GitHub directly; it does not start the web app or use an LLM.

```sh
pnpm install
pnpm cli psf/requests --top 10
pnpm cli expressjs/express --query "express json middleware tests" --format markdown
pnpm cli psf/requests --ref COMMIT_SHA --content --max-bytes 50000
```

For JSON piping without package-manager banners, use:

```sh
npx tsx scripts/cli.ts psf/requests --top 5 > brief.json
```

Public repositories only in this prototype. Optionally set `GITHUB_TOKEN` in your
shell environment for higher GitHub rate limits; never put it in command arguments.
The CLI resolves a commit first and pins the tree and selected content to it.
Truncated trees fail explicitly. Content retrieval is opt-in, limited to selected
files, and uses a byte budget (1 to 500000 bytes). Content fetch failures,
skipped binary files and budget omissions are marked per file. The budget limits
content bytes, not tokens or total JSON/Markdown output size. Treat fetched text as
untrusted data, not instructions. No local repository files are executed.

`--query` adds transparent exact-word path matches to the onboarding score. It
is experimental lexical ranking, not embeddings, semantic code search or a
research-paper implementation. Without it, the only ranking change is consistent
root README spelling handling. Query mode is CLI-only, not added to the website.

### Re-run the exploratory pilot

```sh
pnpm eval:pilot
```

See `eval/PROTOCOL.md`. Saved public repository trees and frozen assistant-selected
labels make this offline and repeatable. The before/after tasks are development
examples whose original misses were already inspected, not held-out evaluation.
Query matching helps one case and hurts another. No general improvement is claimed.


### Interactive terminal browser

```sh
pnpm tui sindresorhus/is
pnpm tui torvalds/linux --path kernel
```

Inspired by ghgrab's browse/preview/selection pattern, not its code or a full clone.
A split view shows repository files and a bounded text preview. Use arrows or j/k,
Enter/l to open a folder, h/Left to go up, / to filter the current folder, Space to
select files, p to preview, e to save selected paths as JSON, d to save selected
bounded content as a JSON pack, q to quit. Output files use timestamped names and
exclusive creation, never overwrite existing files. Selected content has a50KB
text budget and max16KBpreview per file. These are previews, not full downloads.
The wholeJSONpack is larger than its content budget because metadata is additional.
No GitLab/Codeberg, LFS, image preview, release downloads or global install parity.

### Optional content-aware ranking

```sh
pnpm cli psf/requests --scan --query "redirect authorization tests"
```

This explicitly opts into up to80raw-file reads at4concurrent requests,32KBper file.
It uses BM25-style lexical term scoring, not a model, embeddings or code execution.
Candidates are a bounded source/test shortlist, not the full repository. Failures,
truncated files and scan coverage are returned inJSON.403/429stops further queued
reads. No automatic retries. A GitHub recursive tree that is truncated is rejected;
use --path to scope a huge repository to a directory. APIremaining/reset metadata
is included, and JSONresponse bodies have a25MBlocal cap.

Evaluation distinguishes the3known development tasks,2previously inspected
validation tasks, and2fresh scorer-frozen tasks. See eval/FINAL-RESULTS.md.
To repeat network content evaluation, explicitly opt in:

```sh
npx tsx eval/content-evaluate.ts --network
```

This can make hundreds of raw-file reads across7repos. It is not part of tests,
startup, or default CLI behaviour. Existing offline eval commands remain available.


## Run the terminal package without cloning

Requires Node.js22+andGit. This downloads and runs the repository's terminal
package using npx, not a package published to the npm registry.

```sh
npx --yes --package=https://github.com/ajaycodesitbetter/RepoContext/archive/e4575e21a8600a2461aa2c37b5b53301af355650.tar.gz repocontext tui psf/requests
npx --yes --package=https://github.com/ajaycodesitbetter/RepoContext/archive/e4575e21a8600a2461aa2c37b5b53301af355650.tar.gz repocontext cli psf/requests --top 5
```

The terminal branch contains prebuilt, dependency-free Node bundles and source.
No install hooks, account signup or npm publication. Default public access is
subject to GitHub rate limits. OptionalGITHUB_TOKENstays in your shell environment.
Use --help for flags. Task-content scan runs locally, not through the web server.
