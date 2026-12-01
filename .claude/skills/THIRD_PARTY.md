# Third-party material in these skills

Some rules in our skills are paraphrased from the open-source projects below. No file was copied verbatim: the text
was reworded, shortened and adapted to this repo, so each item is **paraphrased and modified**. Nothing from these
projects is installed or fetched at runtime. Sources were read at the pinned commits so the content cannot drift.

## laravel/boost

| | |
|---|---|
| Repository | https://github.com/laravel/boost |
| Pinned commit | `7d886a5f256dae52cdbf24eaef58e1b42b1387ab` |
| License | MIT |
| Copyright | Copyright (c) Taylor Otwell |
| Note | Paraphrased and modified; not a verbatim copy |

Files used (all under `.ai/laravel/skill/` at the pinned commit):

| Source file | Used in |
|---|---|
| `laravel-best-practices/rules/db-performance.md` | `laravel-best-practices` section 13 (constrained eager-load keys, `withCount`, `chunkById` / `lazy` / `cursor`, indexes for measured query patterns) |
| `laravel-best-practices/rules/architecture.md` | `laravel-best-practices` section 13 (deterministic `ORDER BY` with tie-breaker, atomic locks) |
| `testing-best-practices/rules/review.blade.php` | `phpunit-testing` section 11 (each test detects a distinct defect, review checklist) |
| `testing-best-practices/rules/endpoint-tests.blade.php` | `phpunit-testing` section 11 (endpoint coverage cases, cross-tenant status code, policy-level matrix) |

Ideas deliberately not adopted: `LazilyRefreshDatabase`, "feature test first", runtime fetching of external docs.

MIT License text (from `LICENSE.md` at the pinned commit):

```
The MIT License (MIT)

Copyright (c) Taylor Otwell

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## ClickHouse/agent-skills

| | |
|---|---|
| Repository | https://github.com/ClickHouse/agent-skills |
| Pinned commit | `0d6915c5bfff79282e40e424394e9691cafd488d` |
| License | Apache License 2.0 (`LICENSE` at the pinned commit; README: "Apache 2.0") |
| Copyright | The `LICENSE` file is the unmodified Apache 2.0 text and names no holder (the appendix placeholder `[yyyy] [name of copyright owner]` is unfilled). Credit: ClickHouse/agent-skills authors. |
| Note | Paraphrased and **modified**; not a verbatim copy |

Files used:

| Source file | Used in |
|---|---|
| `skills/clickhouse-best-practices/rules/agent-query-safety.md` | `clickhouse-best-practices` section 11 "Agent query safety" |

Rule names such as `schema-pk-cardinality-order` are cited in `clickhouse-best-practices` only as references to the
upstream rule set; their text is not reproduced.

Changes made (Apache 2.0 section 4(b)): shortened and reworded; examples rewritten for this repo's tables; setting
names re-checked against the ClickHouse 24.8 settings list; the Cloud-defaults table and the generic error-handling
list were dropped; a read-only account and quotas were folded into one bullet.

License text: the full Apache License 2.0 is at
https://github.com/ClickHouse/agent-skills/blob/0d6915c5bfff79282e40e424394e9691cafd488d/LICENSE
(http://www.apache.org/licenses/LICENSE-2.0).

NOTICE file of the upstream repo at the pinned commit (retained as required by section 4(d)):

```
Agent Skills for ClickHouse

This repository includes software developed at Vercel, Inc.
(https://github.com/vercel/agent-skills)

Some files in packages/clickhouse-best-practices-build/src/ are
adapted from the Vercel Agent Skills project:
- types.ts
- parser.ts
- build.ts
- validate.ts

Copyright (c) Vercel, Inc.
Licensed under the MIT License
```

The Vercel-derived files are build tooling in the upstream repo. We use none of them.
