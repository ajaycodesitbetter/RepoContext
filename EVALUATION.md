# Local CLI/TUI checks, 29 November 2026

No code was committed, pushed or deployed. Base commit146de25a63478ba171911a318ac55bee5b4f4dad.

## Ranking: read the split before the numbers

All labels are assistant-selected narrow source/test file sets, not independent
human judgments, exhaustive relevance or a standard benchmark. Original3task
labels were saved before inspecting the original rankings. Their misses were
then used for development. No task-specific filenames/answers were hard-coded.

| Split | Task | Original recall@10 | Final bounded-content recall@10 |
| --- | --- | ---: | ---: |
| Development | Requests redirect auth | 0% | 100% |
| Development | Express JSON middleware | 50% | 100% |
| Development | TypeScript plain-object | 100% | 100% |
| Previously inspected validation | Flask environment config | 0% | 100% |
| Previously inspected validation | HTTPX BasicAuth | 0% | 100% |
| Fresh, scorer frozen before ranking | Click ProgressBar | not measured | 100% |
| Fresh, scorer frozen before ranking | attrs make_class | not measured | 50% |

The first3development tasks contain6labelled files; all6appear in top10, so
recall@10is100%and precision@10is20%. This is not100%task accuracy. The fresh2tasks
find3of4labelled files, recall75%. No tuning followed the fresh miss. attrs make_class
implementation is beyond the32KBprefix read, exposing the per-file scan cap.

The previous path-only query results are preserved separately: they improve
Express but regress the TypeScript task, macro recall@10unchanged at50%.
Content scan is opt-in, BM25-style lexical term scoring on at most80source/test
files,32KB/file. It is not semantic code search or paper replication. Long files,
large candidate sets, lexical mismatch and network failures can lose relevant files.

## Large public repositories

One run, current environment, no robust performance benchmark:

| Repository/mode | Tree entries | End-to-end CLI | Outcome |
| --- | ---: | ---: | --- |
| microsoft/vscode | 26574 | 3.49s | complete tree, summary success |
| kubernetes/kubernetes | 38282 | 4.06s | complete tree, summary success |
| torvalds/linux whole | 71474 returned | 5.39s | explicit error, GitHub tree truncated |
| torvalds/linux --path kernel | scoped | 0.60s | complete scoped tree, warm network/cache |
| VSCode optional content scan |80candidate cap |30.67s |44successful fetches,36failures reported |

VSCode has16331eligible files; scanning80is NOT whole-repository retrieval. Last
APIremaining after scale run28/60, unauthenticated; no API429observed. Raw-file
scan failures are not evidence of APIthrottling. They were surfaced rather than
silently treated as relevance misses. Final code includes failure causes and
stops queued work on403/429, without retries. That final stop path is not a claim
that the observed36failures were throttling.

Full JSON bodies have25MBcap. Recursive truncation is rejected and --path resolves
a subtree at the pinned commit. Sequential path segments consume extraAPIcalls.
Content scan may make many raw-fileGETs and is never on by default.

## Terminal interface verification

Actual pseudo-terminal input drove repository open, /filter, folder entry,
preview, selection, paths export, q exit. Rendered terminal pixels were inspected.
SIGTERM cleanup restored cooked terminal mode and exited130. JSON and Markdown
CLI output, pinned references, content limits and UTF8-safe truncation checked.
Windows-specific console behaviour has not been tested. Node22+required.

## Cross-checks

Studied ghgrab official docs and current RustUI source. Its keyboard/file-browser
pattern informed the interface, not copied code. No full feature parity: no
GitLab/Codeberg, LFS, image previews, release installation, npm global distribution
or MCPserver.

An OracleCodex review of the interim overlay identified sanitisation, byte-limit,
fence sizing, terminal cleanup, failure handling and overfit concerns. Cheap
fixes and targeted tests were applied; the publication package had one additional source/package review by the Oracle reviewer, not a second Codex run. agy and Perplexity
were not run. Websearch and official docs are source checks, not AIcode reviews.

233tests passed, typecheck passed, production build passed. Includes synthetic
25MBresponse, terminalESC/newline,150000backtick-group and total-content404tests.
No human usability study, LLManswer-quality evaluation, token-savings claim or
research-paper replication was performed.

Sources:
- https://github.com/abhixdd/ghgrab
- https://ghgrab.readthedocs.io/en/latest/commands.html
- https://ghgrab.readthedocs.io/en/latest/quickstart.html
- https://github.com/ajaycodesitbetter/RepoContext
