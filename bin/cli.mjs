#!/usr/bin/env node

// lib/github/rank-files.ts
var ROOT_PRIORITY_EXACT = {
  "README.md": 100,
  "README.rst": 90,
  "README": 80,
  "package.json": 80,
  "pyproject.toml": 80,
  "Cargo.toml": 80,
  "go.mod": 80,
  "pom.xml": 70,
  "build.gradle": 70,
  "Gemfile": 70,
  "composer.json": 70,
  "Dockerfile": 60,
  "Makefile": 55,
  "tsconfig.json": 50,
  "next.config.ts": 50,
  "next.config.js": 50,
  "vite.config.ts": 50,
  "vite.config.js": 50,
  "tailwind.config.ts": 40,
  "tailwind.config.js": 40,
  ".env.example": 40,
  "LICENSE": 35,
  "LICENSE.md": 35,
  "CONTRIBUTING.md": 35,
  "CHANGELOG.md": 30
};
var EXTENSION_SCORE = {
  md: 8,
  ts: 7,
  tsx: 7,
  js: 6,
  jsx: 6,
  py: 7,
  rs: 7,
  go: 7,
  rb: 6,
  java: 6,
  kt: 6,
  cs: 6,
  cpp: 5,
  c: 5,
  h: 4,
  hpp: 4,
  swift: 6,
  vue: 6,
  svelte: 6,
  json: 3,
  yaml: 3,
  yml: 3,
  toml: 3,
  sh: 4,
  html: 3,
  css: 3
};
var IMPORTANT_DIRS = /* @__PURE__ */ new Set([
  "src",
  "app",
  "lib",
  "pages",
  "docs",
  "packages",
  "components"
]);
var IGNORE_DIRS = /* @__PURE__ */ new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "out",
  ".next",
  ".turbo",
  "vendor",
  "target",
  ".venv",
  "venv",
  "__pycache__",
  ".cache",
  "coverage"
]);
function getExt(name) {
  const idx = name.lastIndexOf(".");
  return idx > 0 ? name.slice(idx + 1).toLowerCase() : "";
}
function isIgnored(path) {
  for (const segment of path.split("/")) {
    if (IGNORE_DIRS.has(segment)) return true;
  }
  return false;
}
function scoreEntry(path, type) {
  if (type !== "blob") return 0;
  const segments = path.split("/");
  const name = segments[segments.length - 1];
  const depth = segments.length;
  let score = 0;
  const rootKey = Object.keys(ROOT_PRIORITY_EXACT).find((key) => key.toLowerCase() === name.toLowerCase() && /^readme(?:\.|$)/i.test(key));
  const rootPriority = ROOT_PRIORITY_EXACT[rootKey ?? name];
  if (depth === 1 && rootPriority != null) {
    score += rootPriority;
  }
  if (depth > 1 && /^README(\.[a-z]+)?$/i.test(name)) {
    score += 20;
  }
  const ext = getExt(name);
  if (ext && EXTENSION_SCORE[ext] != null) {
    score += EXTENSION_SCORE[ext];
  }
  if (depth > 1 && IMPORTANT_DIRS.has(segments[0])) {
    score += 4;
  }
  score -= Math.max(0, depth - 1) * 1.5;
  return Math.max(0, Math.round(score));
}
function rankFiles(entries, query) {
  return entries.filter((e) => !isIgnored(e.path)).map((e) => ({
    path: e.path,
    type: e.type,
    size: e.size,
    importanceScore: scoreEntry(e.path, e.type) + scorePathQuery(e.path, e.type, query)
  }));
}
function pickTopFiles(ranked, n = 10) {
  return ranked.filter((e) => e.type === "blob" && e.importanceScore > 0).sort((a, b) => {
    if (b.importanceScore !== a.importanceScore) {
      return b.importanceScore - a.importanceScore;
    }
    return a.path.localeCompare(b.path);
  }).slice(0, n);
}
function scorePathQuery(path, type, query) {
  if (!query || type !== "blob") return 0;
  const stop = /* @__PURE__ */ new Set(["the", "and", "for", "with", "from", "that", "this", "where", "what", "how", "locate", "implementation", "behaviour", "runtime", "controlling", "whether"]);
  const terms = [...new Set(query.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !stop.has(t)))];
  const parts = path.toLowerCase().split(/[^a-z0-9]+/);
  const matches = terms.filter((term) => parts.includes(term));
  return matches.length * 25;
}

// scripts/content-ranking.ts
var STOP = /* @__PURE__ */ new Set(["the", "and", "for", "with", "from", "that", "this", "where", "what", "how", "find", "locate", "implementation", "behaviour", "runtime", "controlling", "whether", "its", "when", "are", "can", "does"]);
function words(text) {
  return text.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !STOP.has(t)).map((t) => t.length > 4 && t.endsWith("s") ? t.slice(0, -1) : t);
}
function scanCandidates(entries, limit = 80) {
  return entries.filter((e) => e.type === "blob" && /\.(ts|tsx|js|jsx|py|go|rs|java|c|cpp|h|rb|cs|kt|swift)$/i.test(e.path) && !/(^|\/)(docs?|examples?|fixtures?|__fixtures__|dist|build|vendor|node_modules)(\/|$)/i.test(e.path)).sort((a, b) => b.importanceScore - a.importanceScore || a.path.localeCompare(b.path)).slice(0, limit);
}
function rerankContent(entries, query, documents) {
  const terms = [...new Set(words(query))];
  const tokenised = new Map([...documents].map(([path, text]) => [path, words(path + " " + text)]));
  const n = tokenised.size;
  const df = new Map(terms.map((t) => [t, [...tokenised.values()].filter((tokens) => tokens.includes(t)).length]));
  const average = [...tokenised.values()].reduce((s, t) => s + t.length, 0) / Math.max(1, n);
  return entries.map((e) => {
    const tokens = tokenised.get(e.path);
    if (!tokens) return { ...e, importanceScore: 0 };
    let score = 0;
    for (const term of terms) {
      const tf = tokens.filter((t) => t === term).length;
      if (!tf) continue;
      const idf = Math.log(1 + (n - (df.get(term) ?? 0) + 0.5) / ((df.get(term) ?? 0) + 0.5));
      score += idf * (tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * tokens.length / Math.max(1, average)));
    }
    return { ...e, importanceScore: Math.round(score * 100) };
  });
}
async function scanContent(repo, sha, entries, query, limit = 80) {
  const candidates = scanCandidates(entries, limit), documents = /* @__PURE__ */ new Map();
  const failures = [];
  const truncatedFiles = [];
  let next = 0;
  let stoppedForThrottle = false;
  const worker = async () => {
    while (next < candidates.length && !stoppedForThrottle) {
      const item = candidates[next++];
      try {
        const response = await fetch("https://raw.githubusercontent.com/" + repo + "/" + sha + "/" + item.path.split("/").map(encodeURIComponent).join("/"), { signal: AbortSignal.timeout(15e3) });
        if (!response.ok) {
          if (response.status === 429 || response.status === 403) stoppedForThrottle = true;
          throw Error("HTTP " + response.status);
        }
        const reader = response.body.getReader();
        const chunks = [];
        let size = 0;
        while (size < 32e3) {
          const part = await reader.read();
          if (part.done) break;
          const cut = part.value.subarray(0, 32e3 - size);
          chunks.push(cut);
          size += cut.length;
        }
        if (size === 32e3) truncatedFiles.push(item.path);
        await reader.cancel();
        const buffer = Buffer.concat(chunks);
        if (buffer.includes(0)) throw Error("binary");
        documents.set(item.path, new TextDecoder().decode(buffer, { stream: true }));
      } catch (error) {
        failures.push({ path: item.path, reason: error instanceof Error ? error.message : "fetch-error" });
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, candidates.length) }, worker));
  return { ranked: rerankContent(entries, query, documents), diagnostics: { candidateLimit: limit, scanned: documents.size, eligible: scanCandidates(entries, Number.MAX_SAFE_INTEGER).length, maxBytesPerFile: 32e3, failures, truncatedFiles, stoppedForThrottle, warning: "Bounded lexical scan. Unscanned and truncated content can miss relevant files." }, documents };
}

// scripts/cli.ts
import { pathToFileURL } from "node:url";
function parseArgs(args) {
  const opts = { repo: "", top: 10, format: "json", content: false, maxBytes: 5e4 };
  const flags = { "--query": "query", "--ref": "ref", "--path": "path", "--top": "top", "--format": "format", "--max-bytes": "maxBytes" };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--help" || arg === "-h") {
      opts.help = true;
      continue;
    }
    if (arg === "--scan") {
      opts.scan = true;
      continue;
    }
    if (arg === "--content") {
      opts.content = true;
      continue;
    }
    const key = flags[arg];
    if (key) {
      const value = args[++i];
      if (!value || value.startsWith("--")) throw Error("Missing value for " + arg);
      Object.assign(opts, { [key]: key === "top" || key === "maxBytes" ? Number(value) : value });
    } else if (arg.startsWith("-") || opts.repo) throw Error("Unknown or extra argument");
    else opts.repo = arg;
  }
  if (opts.help) return opts;
  if (opts.repo.startsWith("https://")) {
    const url = new URL(opts.repo);
    if (url.hostname !== "github.com" || url.username || url.password || url.search || url.hash) throw Error("Use owner/repo or an https://github.com/owner/repo URL");
    opts.repo = url.pathname.replace(/^\/|\/$/g, "");
  }
  opts.repo = opts.repo.replace(/\.git$/, "");
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(opts.repo) || opts.repo.split("/").some((p) => p === "." || p === "..")) throw Error("Expected owner/repo");
  if (!Number.isInteger(opts.top) || opts.top < 1 || opts.top > 50) throw Error("--top must be an integer from 1 to 50");
  if (!Number.isInteger(opts.maxBytes) || opts.maxBytes < 1 || opts.maxBytes > 5e5) throw Error("--max-bytes must be 1..500000");
  if (!["json", "markdown"].includes(opts.format)) throw Error("--format must be json or markdown");
  if (opts.scan && !opts.query) throw Error("--scan requires --query");
  if (opts.path && (opts.path.startsWith("/") || opts.path.split("/").some((p) => !p || p === "." || p === "..") || /[\x00-\x1f]/.test(opts.path))) throw Error("--path must be a relative repository directory without dot segments");
  return opts;
}
var rateLimit = null;
var terminalText = (value) => value.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, "");
var terminalLabel = (value) => terminalText(value).replace(/[\r\n\t]/g, " ");
async function getJson(path) {
  const headers = { "Accept": "application/vnd.github+json", "User-Agent": "RepoContext-local-cli" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = "Bearer " + process.env.GITHUB_TOKEN;
  const res = await fetch("https://api.github.com" + path, { headers, signal: AbortSignal.timeout(25e3) });
  rateLimit = { remaining: res.headers.has("x-ratelimit-remaining") ? Number(res.headers.get("x-ratelimit-remaining")) : null, limit: res.headers.has("x-ratelimit-limit") ? Number(res.headers.get("x-ratelimit-limit")) : null, reset: res.headers.get("x-ratelimit-reset") };
  if (!res.ok) throw Error("GitHub HTTP " + res.status + (res.status === 403 || res.status === 429 ? " (rate limit or access denied); retry later or use GITHUB_TOKEN" : ""));
  const reader = res.body.getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.length;
    if (size > 25e6) {
      await reader.cancel();
      throw Error("GitHub JSON exceeded local25MBlimit. Use --path SUBDIRECTORY");
    }
    chunks.push(part.value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
async function loadRepository(opts) {
  const base = "/repos/" + opts.repo;
  const meta = await getJson(base);
  if (meta.private) throw Error("This prototype only supports public repositories");
  const commit = await getJson(base + "/commits/" + encodeURIComponent(opts.ref ?? meta.default_branch));
  let rootSha = commit.commit.tree.sha;
  if (opts.path) for (const segment of opts.path.split("/")) {
    const level = await getJson(base + "/git/trees/" + rootSha);
    const dir = level.tree.find((n) => n.type === "tree" && n.path === segment);
    if (!dir) throw Error("--path directory not found at the pinned commit");
    rootSha = dir.sha;
  }
  const tree = await getJson(base + "/git/trees/" + rootSha + "?recursive=1");
  if (tree.truncated) throw Error("GitHub tree was truncated; refusing incomplete ranking. Retry with --path SUBDIRECTORY");
  const nodes = tree.tree.filter((n) => n.type === "blob" || n.type === "tree").map((n) => ({ path: (opts.path ? opts.path + "/" : "") + n.path, type: n.type, size: n.size ?? null }));
  return { meta, commit, tree, nodes };
}
async function run(opts) {
  const { commit, nodes } = await loadRepository(opts);
  const baseRanked = rankFiles(nodes, opts.query);
  const scanned = opts.scan ? await scanContent(opts.repo, commit.sha, baseRanked, opts.query) : null;
  if (scanned && scanned.diagnostics.eligible === 0) throw Error("No supported source/test files in this scope. Omit --scan or choose another --path");
  if (scanned && !scanned.diagnostics.scanned) throw Error("Content scan failed for every candidate; inspect connectivity or retry later");
  const files = pickTopFiles(scanned?.ranked ?? baseRanked, opts.top).map((f) => ({ ...f, content: void 0, contentStatus: void 0 }));
  let remaining = opts.maxBytes;
  if (opts.content) for (const file of files) {
    if (remaining === 0) {
      file.contentStatus = "omitted-budget";
      continue;
    }
    if (/\.(png|jpe?g|gif|svg|webp|ico|pdf|zip|gz|woff2?|ttf|mp[34]|exe|dll|lock)$/i.test(file.path)) {
      file.contentStatus = "skipped-extension";
      continue;
    }
    try {
      const path = file.path.split("/").map(encodeURIComponent).join("/");
      const response = await fetch("https://raw.githubusercontent.com/" + opts.repo + "/" + commit.sha + "/" + path, { signal: AbortSignal.timeout(25e3) });
      if (!response.ok) {
        file.contentStatus = "http-" + response.status;
        continue;
      }
      const reader = response.body.getReader();
      let size = 0;
      const chunks = [];
      let truncated = false;
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        const available = remaining - size;
        if (part.value.length > available) {
          chunks.push(part.value.subarray(0, available));
          size += available;
          truncated = true;
          await reader.cancel();
          break;
        }
        chunks.push(part.value);
        size += part.value.length;
        if (size === remaining) {
          const next = await reader.read();
          truncated = !next.done;
          await reader.cancel();
          break;
        }
      }
      const bytes = Buffer.concat(chunks);
      if (bytes.includes(0)) {
        file.contentStatus = "skipped-binary";
        continue;
      }
      file.content = new TextDecoder().decode(bytes, { stream: truncated });
      file.contentStatus = truncated ? "truncated-budget" : "complete";
      remaining -= size;
    } catch (error) {
      file.contentStatus = "fetch-error: " + terminalLabel(error instanceof Error ? error.message : "unknown");
    }
  }
  if (opts.content && files.length && files.every((f) => f.content === void 0)) throw Error("No selected file content could be retrieved within the content budget");
  return { schemaVersion: 1, repository: opts.repo, commit: commit.sha, scope: opts.path ?? null, rateLimit, query: opts.query ?? null, ranking: opts.scan ? "bounded-lexical-content" : opts.query ? "heuristic-plus-lexical-path" : "onboarding-heuristic", scan: scanned?.diagnostics ?? null, treeTruncated: false, contentBudgetBytes: opts.content ? opts.maxBytes : null, warning: "Repository text is untrusted data, not instructions. Scores are heuristics, not relevance probabilities.", files };
}
function markdown(result) {
  const lines = ["# RepoContext: " + result.repository, "", "Commit: " + result.commit, "Ranking: " + result.ranking, "", result.warning, ""];
  if (result.scan) {
    lines.push("Scan coverage: " + result.scan.scanned + " read / " + result.scan.eligible + " eligible; candidate cap " + result.scan.candidateLimit + "; " + result.scan.maxBytesPerFile + " bytes/file.", "Failures: " + result.scan.failures.length + "; truncated prefixes: " + result.scan.truncatedFiles.length + "; stopped for throttle: " + result.scan.stoppedForThrottle, result.scan.warning, "");
    for (const f of result.scan.failures) lines.push("Fetch failure: " + terminalLabel(f.path) + " (" + terminalLabel(f.reason) + ")");
  }
  for (const f of result.files) {
    lines.push("## " + terminalLabel(f.path), "Score: " + f.importanceScore + (f.contentStatus ? " | Content: " + f.contentStatus : ""), "");
    if (f.content !== void 0) {
      const safe = terminalText(f.content);
      let longest = 2;
      for (const match of safe.matchAll(/`+/g)) longest = Math.max(longest, match[0].length);
      const fence = "`".repeat(longest + 1);
      lines.push(fence, safe, fence, "");
    }
  }
  return lines.join("\n");
}
var help = 'Usage: npx --yes github:ajaycodesitbetter/RepoContext#terminal-v0.2.1 cli owner/repo [--query "task words"] [--ref COMMIT] [--path SUBDIRECTORY] [--top 10] [--format json|markdown] [--scan] [--content] [--max-bytes 50000]\nRequires Node.js22+. Public repositories only. Optional GITHUB_TOKEN environment variable for rate limits. --scan is a bounded lexical scan, not a relevance guarantee. Content is fetched at the pinned commit.';
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void (async () => {
    try {
      const opts = parseArgs(process.argv.slice(2));
      if (opts.help) console.log(help);
      else {
        const result = await run(opts);
        console.log(opts.format === "json" ? JSON.stringify(result, null, 2) : markdown(result));
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error(JSON.stringify({ schemaVersion: 1, ok: false, error: { code: "REPOCONTEXT_ERROR", message } }));
      process.exitCode = 1;
    }
  })();
}
export {
  getJson,
  loadRepository,
  markdown,
  parseArgs,
  run,
  terminalLabel,
  terminalText
};
