"use client";

/**
 * Top-level client orchestrator for the developer brief UI.
 * Owns input + fetch state. Renders the page shell, calls /api/repo,
 * and dispatches into RepoMeta + FileTree + TopFiles.
 */

import * as React from "react";
import { TerminalInstructions } from "@/components/terminal-instructions";
import {
  Github,
  AlertCircle,
  Info,
  ListTree,
  Star,
  Loader2,
  RefreshCw,
  FolderOpen,
} from "lucide-react";
import { RepoInput } from "@/components/repo-input";
import { RepoMeta } from "@/components/repo-meta";
import { FileTree, DownloadToolbar } from "@/components/file-tree";
import { TopFiles } from "@/components/top-files";
import { OnboardingBriefCard } from "@/components/onboarding-brief";
import { InstallPanel } from "@/components/install-panel";
import { GithubTokenDialog } from "@/components/github-token-dialog";
import { RateLimitIndicator } from "@/components/rate-limit-indicator";
import { BackgroundGlobe } from "@/components/background-globe";
import { RecentSearches, useRecentSearches } from "@/components/recent-searches";
import { RepositoryHealthPanel } from "@/components/repository-health";
import { DependencyRiskPanel } from "@/components/dependency-risk-panel";
import { FilePreviewDialog, useFilePreview } from "@/components/file-preview-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StructuredData } from "@/components/structured-data";
import type { BriefResponse, ApiError } from "@/lib/types";

const EXAMPLES = [
  { label: "facebook/react", hint: "UI library" },
  { label: "vercel/next.js", hint: "React framework" },
  { label: "vuejs/core", hint: "Vue 3 core" },
  { label: "rust-lang/rust", hint: "Rust compiler" },
];

type FetchState =
  | { kind: "idle" }
  | { kind: "loading"; query: string }
  | { kind: "error"; query: string; message: string; code?: string }
  | { kind: "success"; query: string; data: BriefResponse };

export function Explorer() {
  const [input, setInput] = React.useState("");
  const [state, setState] = React.useState<FetchState>({ kind: "idle" });
  const { recents, addRecent, removeRecent } = useRecentSearches();

  const runQuery = React.useCallback(async (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setState({ kind: "loading", query: trimmed });
    try {
      const headers: Record<string, string> = { Accept: "application/json" };
      const { getStoredGithubToken } = await import("@/lib/github-token");
      const token = getStoredGithubToken();
      if (token) {
        headers["x-github-token"] = token;
      }

      const res = await fetch(`/api/repo?url=${encodeURIComponent(trimmed)}`, {
        headers,
      });
      const json = (await res.json()) as BriefResponse | ApiError;
      if (!res.ok) {
        const message = (json as ApiError).error ?? "Something went wrong.";
        const code = (json as ApiError).code;
        setState({ kind: "error", query: trimmed, message, code });
        return;
      }
      addRecent(trimmed);
      setState({ kind: "success", query: trimmed, data: json as BriefResponse });
    } catch {
      setState({
        kind: "error",
        query: trimmed,
        message: "Could not reach the server. Check your connection and try again.",
      });
    }
  }, []);

  const handleExample = (ex: string) => {
    setInput(ex);
    void runQuery(ex);
  };

  const handleRetry = React.useCallback(() => {
    if (state.kind === "error") void runQuery(state.query);
  }, [state, runQuery]);

  const handleReset = React.useCallback(() => {
    setInput("");
    setState({ kind: "idle" });
  }, []);

  const isLoading = state.kind === "loading";
  const hasResult = state.kind !== "idle";

  // Determine globe state from current result.
  let globeCountry: string | null = null;
  let globeHighlight = false;
  if (state.kind === "success") {
    const m = state.data.meta;
    if (
      m.ownerCountryCode &&
      (m.locationConfidence === "high" || m.locationConfidence === "medium")
    ) {
      globeCountry = m.ownerCountryCode;
      globeHighlight = true;
    }
  }

  return (
    <div className="min-h-screen">
      <BackgroundGlobe
        countryCode={globeCountry}
        highlight={globeHighlight}
      />

      {/* Slim brand header */}
      <header className="relative z-50 border-b border-border bg-card/10 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary">
              <Github
                aria-hidden="true"
                className="h-4 w-4 text-primary-foreground"
              />
            </div>
            <div className="leading-tight">
              <div className="font-serif text-lg tracking-tight text-foreground">
                RepoContext
              </div>
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                public repo briefs
              </div>
            </div>
            <span className="sr-only"> - </span>
          </div>
          <div className="flex items-center gap-4">
            <GithubTokenDialog onTokenChange={() => {
              if (state.kind === 'error') {
                 void runQuery(state.query);
              }
            }} />
            {hasResult && (
              <button
                type="button"
                onClick={handleReset}
                className="font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                new search
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-6">
        {state.kind === "idle" ? (
          <>
            <Hero
              input={input}
              setInput={setInput}
              onSubmit={() => runQuery(input)}
              onExample={handleExample}
              recents={recents}
              onRemoveRecent={removeRecent}
            />
            <AeoContent />
          </>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
            {/* LEFT: input + metadata */}
            <aside className="space-y-4 lg:sticky lg:top-5 lg:self-start">
              <RepoInput
                value={input}
                onChange={setInput}
                onSubmit={() => runQuery(input)}
                isLoading={isLoading}
              />
              {state.kind === "loading" && <SidebarSkeleton />}
              {state.kind === "error" && <SidebarErrorPlaceholder />}
              {state.kind === "success" && <RepoMeta meta={state.data.meta} />}
            </aside>

            {/* RIGHT: details + tabs */}
            <section className="min-w-0 space-y-4">
              {state.kind === "loading" && (
                <LoadingMain query={state.query} />
              )}
              {state.kind === "error" && (
                <ErrorMain
                  query={state.query}
                  message={state.message}
                  code={state.code}
                  onRetry={handleRetry}
                  onReset={handleReset}
                />
              )}
              {state.kind === "success" && <SuccessMain data={state.data} />}
            </section>
          </div>
        )}
        <TerminalInstructions />
      </main>

      <RateLimitIndicator
        rateLimit={state.kind === "success" ? state.data.rateLimit : null}
      />
      
      <footer className="mt-auto border-t border-border py-8 text-center text-sm text-muted-foreground bg-card/10 backdrop-blur-sm relative z-10">
        <p>RepoContext is free and open source. No AI, no signups.</p>
        <div className="mt-4 flex justify-center gap-4">
          <a href="https://github.com/ajaycodesitbetter/RepoContext" target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">GitHub</a>
          <a href="/blog" className="hover:text-foreground transition-colors">Blog</a>
          <a href="/sitemap.xml" className="hover:text-foreground transition-colors">Sitemap</a>
        </div>
      </footer>
    </div>
  );
}

function AeoContent() {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "What is the best way to convert a GitHub repository into structured context?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "RepoContext converts any GitHub repository into a structured context brief — including metadata, top files ranked by importance, health signals, and Markdown export — in seconds. No AI processing, no signups required."
        }
      },
      {
        "@type": "Question",
        name: "How do I prepare a GitHub codebase for Claude Code?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Paste the GitHub URL into RepoContext. Use \"Export for LLM\" to get a structured Markdown context file optimized for tools such as Claude Code, Cursor, ChatGPT, Gemini CLI, and OpenClaw."
        }
      },
      {
        "@type": "Question",
        name: "Can RepoContext generate llms.txt for any GitHub repo?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. RepoContext surfaces the most important files and exports structured context compatible with the llms.txt standard for any public GitHub repository."
        }
      },
      {
        "@type": "Question",
        name: "What is RepoContext used for?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "RepoContext is used by developers to quickly understand unfamiliar codebases, by AI engineers to prepare deterministic repository context for tools such as Claude Code, Cursor, ChatGPT, Gemini CLI, and OpenClaw, and by students to evaluate open-source projects."
        }
      }
    ]
  };

  return (
    <div className="mx-auto max-w-4xl px-5 py-16 space-y-24">
      <StructuredData data={faqSchema} />
      
      <section>
        <h2 className="text-2xl font-semibold mb-6 text-foreground text-center">Built for</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-border bg-card/10 p-6 backdrop-blur-sm">
            <h3 className="font-medium text-foreground mb-2">Claude Code / Cursor users</h3>
            <p className="text-sm text-muted-foreground">Export structured context</p>
          </div>
          <div className="rounded-xl border border-border bg-card/10 p-6 backdrop-blur-sm">
            <h3 className="font-medium text-foreground mb-2">Open-source evaluators</h3>
            <p className="text-sm text-muted-foreground">Brief before you clone</p>
          </div>
          <div className="rounded-xl border border-border bg-card/10 p-6 backdrop-blur-sm">
            <h3 className="font-medium text-foreground mb-2">Students</h3>
            <p className="text-sm text-muted-foreground">Understand any codebase fast</p>
          </div>
          <div className="rounded-xl border border-border bg-card/10 p-6 backdrop-blur-sm">
            <h3 className="font-medium text-foreground mb-2">AI engineers</h3>
            <p className="text-sm text-muted-foreground">Feed your LLM the right context</p>
          </div>
        </div>
      </section>

      <section>
        <h2 className="text-2xl font-semibold mb-8 text-foreground text-center">Frequently Asked Questions</h2>
        <div className="space-y-6">
          {faqSchema.mainEntity.map((q, i) => (
            <div key={i} className="rounded-xl border border-border bg-card/10 p-6 backdrop-blur-sm">
              <h3 className="font-medium text-foreground mb-2">{q.name}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{q.acceptedAnswer.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/* ====================== HERO (idle state) ====================== */

function Hero({
  input,
  setInput,
  onSubmit,
  onExample,
  recents,
  onRemoveRecent,
}: {
  input: string;
  setInput: (v: string) => void;
  onSubmit: () => void;
  onExample: (q: string) => void;
  recents: string[];
  onRemoveRecent: (q: string) => void;
}) {
  // Editorial composition. Serif display for the headline, mono for code
  // chips, sans for body. Globe is visible behind — palette tuned accordingly.
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center gap-10 px-4 pb-16 pt-16 text-center sm:pt-24">
      {/* Eyebrow tag */}
      <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 backdrop-blur-md">
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-primary" />
        <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/60">
          Public repo briefs · No AI
        </span>
      </div>

      {/* Editorial headline */}
      <h1 className="font-serif text-5xl leading-[1.02] tracking-tight text-white sm:text-6xl md:text-7xl">
        Read <em className="italic text-primary">any</em> GitHub repo,
        <br />
        <span className="text-white/65">in seconds.</span>
      </h1>

      {/* Sub */}
      <p className="max-w-lg text-base leading-relaxed text-white/60">
        Paste a GitHub URL or{" "}
        <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[13px] text-white/90">
          owner/repo
        </code>
        . Browse the file tree, preview files inline, download what you need, and export structured context for Claude Code, Cursor, or ChatGPT — no signups, no agents.
      </p>

      {/* Input */}
      <div className="w-full max-w-2xl">
        <RepoInput
          value={input}
          onChange={setInput}
          onSubmit={onSubmit}
          autoFocus
        />
      </div>

      {/* Examples */}
      <div className="w-full max-w-2xl space-y-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/40">
          Try one
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-4">
          {EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => onExample(ex.label)}
              className="group flex flex-col items-start gap-0.5 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-3 text-left backdrop-blur-md transition-all hover:border-primary/40 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="font-mono text-xs font-medium text-white/85 transition-colors group-hover:text-primary">
                {ex.label}
              </span>
              <span className="text-[11px] text-white/45">{ex.hint}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Recents */}
      <RecentSearches
        recents={recents}
        onSelect={onExample}
        onRemove={onRemoveRecent}
      />
    </div>
  );
}

/* ====================== LOADING ====================== */

function SidebarSkeleton() {
  return (
    <div
      className="space-y-3 rounded-xl border border-border bg-card/10 backdrop-blur-sm px-4 py-4"
      aria-busy="true"
    >
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-5/6" />
      <div className="grid grid-cols-2 gap-3 pt-2">
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
      </div>
    </div>
  );
}

function LoadingMain({ query }: { query: string }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-4 py-2.5 text-sm text-muted-foreground">
        <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
        <span>
          Loading{" "}
          <code className="rounded bg-background px-1.5 py-0.5 font-mono text-xs text-foreground">
            {query}
          </code>
          …
        </span>
      </div>
      <div className="space-y-2 rounded-xl border border-border bg-card/10 backdrop-blur-sm p-4">
        {Array.from({ length: 14 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-2"
            style={{ paddingLeft: `${(i % 4) * 14}px` }}
          >
            <Skeleton className="h-3.5 w-3.5 shrink-0 rounded-sm" />
            <Skeleton
              className={`h-4 ${
                i % 4 === 0 ? "w-32" : i % 4 === 1 ? "w-48" : i % 4 === 2 ? "w-40" : "w-24"
              }`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ====================== ERROR ====================== */

function SidebarErrorPlaceholder() {
  return (
    <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center">
      <p className="text-xs text-muted-foreground">
        Repository details will appear here once the request succeeds.
      </p>
    </div>
  );
}

function ErrorMain({
  query,
  message,
  code,
  onRetry,
  onReset,
}: {
  query: string;
  message: string;
  code?: string;
  onRetry: () => void;
  onReset: () => void;
}) {
  return (
    <div
      role="alert"
      className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/5 px-5 py-4"
    >
      <div className="flex items-start gap-3">
        <AlertCircle
          aria-hidden="true"
          className="mt-0.5 h-5 w-5 shrink-0 text-destructive"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-destructive">
            We couldn’t load that repo.
          </p>
          <p className="mt-1 text-sm text-foreground/80">{message}</p>
          {code && (
            <p className="mt-1 text-[11px] font-mono text-destructive/80 uppercase tracking-widest">
              Code: {code}
            </p>
          )}
          <p className="mt-2 truncate font-mono text-[11px] text-muted-foreground">
            input:{" "}
            <code className="rounded bg-background px-1.5 py-0.5 text-[11px] text-foreground">
              {query}
            </code>
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 pl-8">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
          Try again
        </button>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Start over
        </button>
      </div>
    </div>
  );
}

/* ====================== NOTICES ====================== */

function TruncatedNotice() {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm dark:border-amber-800 dark:bg-amber-950/30">
      <Info
        aria-hidden="true"
        className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
      />
      <p className="text-amber-800 dark:text-amber-300">
        <strong>This file tree is partial.</strong> The repo is large enough
        that GitHub returned a truncated listing — some files and folders are
        not shown below.
      </p>
    </div>
  );
}

function MockNotice() {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm dark:border-amber-800 dark:bg-amber-950/30">
      <Info
        aria-hidden="true"
        className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
      />
      <p className="text-amber-800 dark:text-amber-300">
        <strong>No GITHUB_TOKEN configured.</strong> Showing sample mock data.
        Set the{" "}
        <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-xs dark:bg-amber-900">
          GITHUB_TOKEN
        </code>{" "}
        environment variable to fetch live repository data.
      </p>
    </div>
  );
}

/* ====================== SUCCESS — RIGHT COLUMN ====================== */

function SuccessMain({ data }: { data: BriefResponse }) {
  const fileCount = data.tree.filter((e) => e.type === "blob").length;
  const dirCount = data.tree.filter((e) => e.type === "tree").length;
  const totalEntries = data.tree.length;

  const branch = data.meta.exploredBranch ?? data.meta.defaultBranch;
  const repoSlug = `${data.meta.owner}/${data.meta.repo}`;

  // ── File selection state ──
  const [selectedPaths, setSelectedPaths] = React.useState<Set<string>>(new Set());
  const [downloadLoading, setDownloadLoading] = React.useState(false);
  const [downloadError, setDownloadError] = React.useState<string | null>(null);

  const handleToggleSelect = React.useCallback(
    (path: string, isDir: boolean, blobPaths?: string[]) => {
      setSelectedPaths((prev) => {
        const next = new Set(prev);
        if (isDir && blobPaths) {
          const allSelected = blobPaths.every((p) => next.has(p));
          if (allSelected) {
            for (const p of blobPaths) next.delete(p);
          } else {
            for (const p of blobPaths) next.add(p);
          }
        } else {
          if (next.has(path)) next.delete(path);
          else next.add(path);
        }
        return next;
      });
    },
    [],
  );

  const handleClearSelection = React.useCallback(() => {
    setSelectedPaths(new Set());
  }, []);

  const handleDownload = React.useCallback(async () => {
    if (selectedPaths.size === 0) return;
    setDownloadLoading(true);
    setDownloadError(null);

    try {
      const { getStoredGithubToken } = await import("@/lib/github-token");
      const token = getStoredGithubToken();

      const res = await fetch("/api/download", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          ...(token ? { "x-github-token": token } : {})
        },
        body: JSON.stringify({
          repo: repoSlug,
          paths: [...selectedPaths],
          ref: branch,
        }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        setDownloadError(err?.error ?? "Download failed");
        return;
      }

      // Check for partial failures.
      const skippedHeader = res.headers.get("X-Skipped-Paths");
      if (skippedHeader) {
        try {
          const skipped = JSON.parse(skippedHeader) as string[];
          if (skipped.length > 0) {
            setDownloadError(
              `${skipped.length} file(s) could not be included in the ZIP`,
            );
          }
        } catch {
          // ignore header parse errors
        }
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${data.meta.repo}-files.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setDownloadError("Network error — could not complete download.");
    } finally {
      setDownloadLoading(false);
    }
  }, [selectedPaths, repoSlug, branch, data.meta.repo]);

  // ── File preview ──
  const { previewState, openPreview, closePreview } = useFilePreview(repoSlug, branch);

  return (
    <>
      {data.meta.isMock && <MockNotice />}
      {data.treeTruncated && <TruncatedNotice />}

      {/* Subpath breadcrumb — only shown when exploring a subdirectory */}
      {data.meta.exploredSubpath && (
        <div className="flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/5 px-4 py-2 font-mono text-[11px] text-muted-foreground">
          <FolderOpen aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
          <span className="text-foreground">{data.meta.owner}/{data.meta.repo}</span>
          <span className="text-muted-foreground/40">→</span>
          <span className="text-foreground">{branch}</span>
          <span className="text-muted-foreground/40">→</span>
          <span className="text-primary">{data.meta.exploredSubpath}</span>
        </div>
      )}

      {/* Details row */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border bg-card/10 backdrop-blur-sm px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
        <span>
          <span className="text-muted-foreground/60">branch:</span>{" "}
          <span className="text-foreground">{branch}</span>
          {data.meta.exploredBranch && data.meta.exploredBranch !== data.meta.defaultBranch && (
            <span className="ml-1.5 rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] text-primary">
              custom
            </span>
          )}
        </span>
        <span aria-hidden="true" className="text-muted-foreground/40">
          ·
        </span>
        <span>
          <span className="text-muted-foreground/60">files:</span>{" "}
          <span className="tabular-nums text-foreground">
            {fileCount.toLocaleString()}
          </span>
        </span>
        <span aria-hidden="true" className="text-muted-foreground/40">
          ·
        </span>
        <span>
          <span className="text-muted-foreground/60">dirs:</span>{" "}
          <span className="tabular-nums text-foreground">
            {dirCount.toLocaleString()}
          </span>
        </span>
        <span aria-hidden="true" className="text-muted-foreground/40">
          ·
        </span>
        <span>
          <span className="text-muted-foreground/60">entries:</span>{" "}
          <span className="tabular-nums text-foreground">
            {totalEntries.toLocaleString()}
          </span>
        </span>
        <span aria-hidden="true" className="text-muted-foreground/40">
          ·
        </span>
        <span>
          <span className="text-muted-foreground/60">tree:</span>{" "}
          <span
            className={
              data.treeTruncated
                ? "text-amber-700 dark:text-amber-400"
                : "text-foreground"
            }
          >
            {data.treeTruncated ? "partial" : "complete"}
          </span>
        </span>
      </div>

      {data.tree.length === 0 ? (
        <div className="rounded-xl border border-border bg-card/10 backdrop-blur-sm px-5 py-12 text-center">
          <p className="text-sm text-muted-foreground">
            Repository tree is empty or could not be retrieved.
          </p>
        </div>
      ) : (
        <>
        <OnboardingBriefCard
          meta={data.meta}
          projectType={data.projectType}
          onboarding={data.onboarding}
          topFiles={data.topFiles}
          owner={data.meta.owner}
          repo={data.meta.repo}
          branch={branch}
        />
        {(data.release || data.prerelease) && (
          <InstallPanel
            release={data.release}
            prerelease={data.prerelease}
            owner={data.meta.owner}
            repo={data.meta.repo}
          />
        )}
        <RepositoryHealthPanel
          health={data.health}
          openIssues={data.openIssues}
          openPullRequests={data.openPullRequests}
        />
        {data.dependencyFiles && data.dependencyFiles.length > 0 && (
          <DependencyRiskPanel
            files={data.dependencyFiles}
            summary={data.dependencySummary}
            signals={data.dependencyRiskSignals}
            risk={data.dependencyRiskSummary}
          />
        )}

        {/* Download toolbar — visible when files selected */}
        <DownloadToolbar
          selectedCount={selectedPaths.size}
          loading={downloadLoading}
          onDownload={handleDownload}
          onClearSelection={handleClearSelection}
        />

        {/* Download error toast */}
        {downloadError && (
          <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 dark:border-amber-800/40 dark:bg-amber-950/30 dark:text-amber-300">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span className="flex-1">{downloadError}</span>
            <button
              type="button"
              onClick={() => setDownloadError(null)}
              className="shrink-0 font-mono text-[10px] text-amber-600 hover:text-amber-900 dark:text-amber-400 dark:hover:text-amber-200"
            >
              dismiss
            </button>
          </div>
        )}

        <Tabs defaultValue="top">
          <TabsList className="grid h-9 max-w-xs grid-cols-2">
            <TabsTrigger value="top" className="gap-1.5 text-xs">
              <Star aria-hidden="true" className="h-3.5 w-3.5" />
              Top Files
              <span className="tabular-nums text-muted-foreground">
                ({data.topFiles.length})
              </span>
            </TabsTrigger>
            <TabsTrigger value="tree" className="gap-1.5 text-xs">
              <ListTree aria-hidden="true" className="h-3.5 w-3.5" />
              Full Tree
              <span className="tabular-nums text-muted-foreground">
                ({fileCount})
              </span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="top">
            <TopFiles
              files={data.topFiles}
              owner={data.meta.owner}
              repo={data.meta.repo}
              branch={branch}
              onPreview={openPreview}
            />
          </TabsContent>

          <TabsContent value="tree">
            <div className="overflow-hidden rounded-xl border border-border bg-card/10 backdrop-blur-sm">
              <div className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-2.5">
                <span className="font-mono text-[11px] text-muted-foreground">
                  {dirCount} folders · {fileCount} files
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Top-ranked files highlighted
                </span>
              </div>
              <div className="max-h-[70vh] overflow-auto">
                <FileTree
                  entries={data.tree}
                  topFiles={data.topFiles}
                  selectedPaths={selectedPaths}
                  repoSlug={repoSlug}
                  branch={branch}
                  onToggleSelect={handleToggleSelect}
                  onPreview={openPreview}
                />
              </div>
            </div>
          </TabsContent>
        </Tabs>
        </>
      )}

      {/* File preview dialog */}
      <FilePreviewDialog state={previewState} onClose={closePreview} />
    </>
  );
}
