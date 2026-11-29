# Exploratory local evaluation

Original product commit: 146de25a63478ba171911a318ac55bee5b4f4dad.

Run `pnpm eval:pilot` with dependencies installed. Saved public repository trees
contain exact commit IDs. No network is required to repeat the ranking evaluation.
`original-rank-files.ts` is the unmodified original source, preserved for comparison.

Labels were selected by the assistant from actual implementation/test source and
saved before the original API rankings were inspected. They are two narrow
implementation/test paths per task, not Ajay's independent manual labels,
exhaustive ground truth, or an established benchmark. The original local ranking
was checked against all three live deployed API top-ten lists and matched exactly.

Both the README fix and the optional lexical query scorer were developed AFTER
observing those original misses. Their results on these same tasks are therefore
DEVELOPMENT-SET DIAGNOSTICS, not held-out evaluation. Do not tune on these tasks and
then call them independent evidence.

Methods:
- original: preserved original ranking;
- revised: README spelling correction, no query;
- queryAware: revised scoring plus the exact natural-language task as a lexical
  path query, no manually rewritten search terms;
- readme_first: root README first (case-insensitive), then alphabetical paths.
  This is a deliberately weak baseline, not a state-of-the-art competitor.

All methods use the same candidates after ignored-directory filtering.
Precision@K = labelled relevant selected files / K.
Recall@K = labelled relevant selected files / 2.

Recall@5 / recall@10:

| Case | Original | Revised README only | Optional query | Baseline |
| --- | --- | --- | --- | --- |
| Requests redirect auth | 0% / 0% | 0% / 0% | 0% / 0% | 0% / 0% |
| Express JSON middleware | 50% / 50% | 0% / 50% | 100% / 100% | 0% / 0% |
| TypeScript plain-object | 0% / 100% | 0% / 100% | 0% / 50% | 0% / 0% |

Original and optional-query macro recall@10 are BOTH 50%. Query mode helps one
case and hurts another. No uniform improvement is demonstrated. The query scorer
matches exact path words; it does not read source to understand a task, use
embeddings, learn weights, or implement a named research paper. README scoring
normalisation fixes a spelling inconsistency but can displace task files at a
fixed K. General onboarding and task-specific retrieval are different objectives.

No coding success, LLM answer quality, human onboarding, latency advantage or token
savings was measured. Three selected cases cannot support broad performance claims.
Use more independently labelled held-out tasks before making such claims.
