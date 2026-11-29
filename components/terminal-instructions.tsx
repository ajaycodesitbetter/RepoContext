export function TerminalInstructions() {
  return (
    <section id="terminal" aria-labelledby="terminal-title" className="relative z-10 mx-auto my-12 max-w-3xl rounded-lg border border-white/15 bg-[#0a0b0e] p-5 text-left sm:p-8">
      <p className="font-mono text-xs text-primary">TERMINAL</p>
      <h2 id="terminal-title" className="mt-2 text-2xl font-semibold text-white">Browse here. Read from your terminal.</h2>
      <p className="mt-3 text-sm leading-6 text-white/65">Use the keyboard browser, or send JSON and Markdown to your coding tools. Requires Node.js 22+ and Git. No account or model API is required for public repositories.</p>
      <div className="mt-5 space-y-4">
        <div>
          <p className="mb-2 text-sm text-white/80">Interactive file browser</p>
          <pre className="overflow-x-auto rounded-md border border-white/10 bg-black/40 p-4 text-xs text-white/90"><code>npx --yes --package=https://github.com/ajaycodesitbetter/RepoContext/archive/e4575e21a8600a2461aa2c37b5b53301af355650.tar.gz repocontext tui psf/requests</code></pre>
        </div>
        <div>
          <p className="mb-2 text-sm text-white/80">JSON context with optional bounded content search</p>
          <pre className="overflow-x-auto rounded-md border border-white/10 bg-black/40 p-4 text-xs text-white/90"><code>{'npx --yes --package=https://github.com/ajaycodesitbetter/RepoContext/archive/e4575e21a8600a2461aa2c37b5b53301af355650.tar.gz repocontext cli psf/requests \\\n  --scan --query "redirect authorization tests" --content'}</code></pre>
        </div>
      </div>
      <p className="mt-4 text-xs leading-5 text-white/55">Content search is opt-in: at most 80 source/test files, 32 KB per file. It can miss relevant code. Large trees may need <code>--path subdirectory</code>. GitHub rate limits apply. The web brief remains a general onboarding view; task search runs locally in the CLI.</p>
      <p className="mt-3 text-xs leading-5 text-white/55">Keys: arrows or j/k to move, Enter to open, / to filter, Space to select, p to preview, d to save a bounded context pack, q to quit. The explicit archive command also works around an npm 10 GitHub-shorthand issue. The first npx run downloads and runs this repository's terminal package. Review code before running tools from any repository.</p>
      <a className="mt-4 inline-block text-sm text-primary underline underline-offset-4" href="https://github.com/ajaycodesitbetter/RepoContext">Source, setup and evaluation limits on GitHub</a>
    </section>
  );
}
