#!/usr/bin/env bash
# The cost meter of a pipeline run (docs/specs/2026-12-03-workflow-comparison.md, AC-6): reads the Claude Code
# session transcripts (JSONL), the main session AND its subagents, and prints tokens by class, the API price
# of them and the number of agents per agent type. Nothing is estimated: what a transcript does not hold is
# "not reported".
#
#   scripts/run-cost.sh [--json] [--since <ISO time>] [--until <ISO time>] [<session-id | path.jsonl> ...]
#
# No session given: the newest session of this project. A run that used /clear or several sessions: pass all
# their ids. --since/--until cut one session to the part that belongs to the run (UTC, e.g. 2026-12-03T14:05).
#
# Prices are API list prices per 1M tokens (cached 2026-11-03; edit PRICES below when they change). On a
# subscription nobody is billed this amount; it is the common unit that makes two runs comparable.
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
exec python3 - "$ROOT" "$@" <<'PY'
import glob, json, os, re, sys
from collections import defaultdict

# model id prefix -> (input, output, cache read) in $ per 1M tokens. Cache writes: 5m = 1.25 x input, 1h = 2 x input.
PRICES = {
    "claude-fable-5-2": (8.00, 40.00, 0.20),
    "claude-opus-5-5": (4.00, 20.00, 0.20),
    "claude-sonnet-5-5": (2.00, 10.00, 0.10),
}
WRITE_5M, WRITE_1H = 1.25, 2.0
CLASSES = ("input", "write_5m", "write_1h", "read", "output")

root, args = sys.argv[1], sys.argv[2:]
as_json, since, until, targets = False, None, None, []
while args:
    a = args.pop(0)
    if a == "--json": as_json = True
    elif a == "--since": since = args.pop(0)
    elif a == "--until": until = args.pop(0)
    elif a in ("-h", "--help"): sys.exit("usage: scripts/run-cost.sh [--json] [--since T] [--until T] [<session-id | path.jsonl> ...]")
    else: targets.append(a)

slug = re.sub(r"[^A-Za-z0-9]", "-", root)
homes = [os.environ["CLAUDE_CONFIG_DIR"]] if os.environ.get("CLAUDE_CONFIG_DIR") else glob.glob(os.path.expanduser("~/.claude*"))
project_dirs = [d for d in (os.path.join(h, "projects", slug) for h in homes) if os.path.isdir(d)]

def find(target):
    if os.path.isfile(target): return target
    for d in project_dirs:
        p = os.path.join(d, target + ".jsonl")
        if os.path.isfile(p): return p
    sys.exit(f"session not found: {target} (looked in {project_dirs or homes})")

if not targets:
    files = [f for d in project_dirs for f in glob.glob(os.path.join(d, "*.jsonl"))]
    if not files: sys.exit(f"no sessions for this project under {homes}")
    targets = [max(files, key=os.path.getmtime)]
mains = [find(t) for t in targets]

def price(model):
    for prefix, p in PRICES.items():
        if model.startswith(prefix): return p
    return None

def read(path):
    """usage per API response, deduplicated: a response is written once per content block with the same usage."""
    seen, first, last = {}, None, None
    with open(path, errors="replace") as fh:
        for line in fh:
            try: row = json.loads(line)
            except ValueError: continue
            ts = row.get("timestamp")
            if ts and ((since and ts < since) or (until and ts > until)): continue
            if ts:
                first = first or ts
                last = ts
            msg = row.get("message")
            if not isinstance(msg, dict) or not isinstance(msg.get("usage"), dict): continue
            model = msg.get("model") or "unknown"
            if model.startswith("<"): continue
            key = (msg.get("id"), row.get("requestId")) if msg.get("id") else (row.get("uuid"), None)
            seen[key] = (model, msg["usage"], bool(row.get("isSidechain")))
    return list(seen.values()), first, last

def classes(u):
    cc = u.get("cache_creation") if isinstance(u.get("cache_creation"), dict) else None
    w5 = cc.get("ephemeral_5m_input_tokens", 0) if cc else u.get("cache_creation_input_tokens", 0)
    w1 = cc.get("ephemeral_1h_input_tokens", 0) if cc else 0
    return {"input": u.get("input_tokens", 0) or 0, "write_5m": w5 or 0, "write_1h": w1 or 0,
            "read": u.get("cache_read_input_tokens", 0) or 0, "output": u.get("output_tokens", 0) or 0}

tokens = defaultdict(lambda: dict.fromkeys(CLASSES, 0))    # (who, model) -> classes
calls = defaultdict(int)                                    # (who, model) -> API responses
agents = defaultdict(int)                                   # agent type -> count
span = [None, None]

def add(who, rows, first, last):
    for model, usage, _ in rows:
        c = classes(usage)
        for k in CLASSES: tokens[(who, model)][k] += c[k]
        calls[(who, model)] += 1
    if first: span[0] = min(span[0] or first, first)
    if last: span[1] = max(span[1] or last, last)

for main in mains:
    rows, first, last = read(main)
    add("main session", [r for r in rows if not r[2]], first, last)
    inline = [r for r in rows if r[2]]
    if inline:
        add("subagent (inline, type not reported)", inline, None, None)
    sub_dir = os.path.join(os.path.splitext(main)[0], "subagents")
    for path in sorted(glob.glob(os.path.join(sub_dir, "agent-*.jsonl"))):
        rows, first, last = read(path)
        if not rows: continue                                # outside --since/--until
        kind = "not reported"
        meta = os.path.splitext(path)[0] + ".meta.json"
        if os.path.isfile(meta):
            try: kind = json.load(open(meta)).get("agentType") or kind
            except ValueError: pass
        agents[kind] += 1
        add(kind, rows, first, last)

def cost(model, c):
    p = price(model)
    if not p: return None
    i, o, r = p
    return (c["input"] * i + c["write_5m"] * i * WRITE_5M + c["write_1h"] * i * WRITE_1H + c["read"] * r + c["output"] * o) / 1e6

rows, total, total_cost, unpriced = [], dict.fromkeys(CLASSES, 0), 0.0, set()
for (who, model), c in sorted(tokens.items(), key=lambda kv: (kv[0][0] != "main session", kv[0])):
    usd = cost(model, c)
    if usd is None: unpriced.add(model)
    else: total_cost += usd
    for k in CLASSES: total[k] += c[k]
    rows.append({"who": who, "model": model, "agents": agents.get(who) if who != "main session" else None,
                 "responses": calls[(who, model)], **c, "usd": None if usd is None else round(usd, 4)})

result = {"sessions": [os.path.basename(m)[:-6] for m in mains], "first": span[0], "last": span[1],
          "agents": dict(agents), "agents_total": sum(agents.values()), "rows": rows, "total": total,
          "total_tokens": sum(total.values()), "total_usd": round(total_cost, 4), "unpriced_models": sorted(unpriced)}

if as_json:
    print(json.dumps(result, indent=2)); sys.exit(0)

n = lambda v: f"{v:,}"
print(f"Sessions: {', '.join(result['sessions'])}")
print(f"From {span[0] or 'not reported'} to {span[1] or 'not reported'} (UTC, first to last transcript line)")
print(f"Agents started: {result['agents_total']}" + (f" ({', '.join(f'{k} x{v}' for k, v in sorted(agents.items()))})" if agents else ""))
print()
print("| Who | Model | Agents | Responses | Input | Cache write 5m | Cache write 1h | Cache read | Output | $ |")
print("|---|---|---|---|---|---|---|---|---|---|")
for r in rows:
    print(f"| {r['who']} | {r['model']} | {r['agents'] if r['agents'] is not None else '—'} | {r['responses']} | {n(r['input'])} | {n(r['write_5m'])} | "
          f"{n(r['write_1h'])} | {n(r['read'])} | {n(r['output'])} | {'not reported' if r['usd'] is None else format(r['usd'], '.2f')} |")
print(f"| **Total** | | {result['agents_total']} | {sum(r['responses'] for r in rows)} | {n(total['input'])} | {n(total['write_5m'])} | {n(total['write_1h'])} | "
      f"{n(total['read'])} | {n(total['output'])} | {total_cost:.2f} |")
if unpriced:
    print(f"\nNo price for: {', '.join(sorted(unpriced))}. Their cost is not in the total; add them to PRICES in scripts/run-cost.sh.")
print(f"\nRUN COST tokens={result['total_tokens']} usd={total_cost:.2f} agents={result['agents_total']}")
PY
