#!/usr/bin/env python3
"""Stop hook: deterministic gate for AGENTS.md "Every task" steps 2 and 3.

Step 2 (insights): a session that used tools must either record an insight (engineering-insights skill or a
direct edit of an INSIGHTS.md) or say "no new insights".

Step 3 (decisions report): a session that changed code, tests, schema or config (any edited file that is not
Markdown) must end with a "## Decisions I made" section (the list, or "none").

The hook blocks the stop once with a reason that names every missing step. It never blocks twice in a row
(stop_hook_active) and ignores sessions that used no tools.
"""
import json
import sys

WRITE_TOOLS = ("Edit", "Write", "MultiEdit", "NotebookEdit")


def main() -> int:
    try:
        data = json.load(sys.stdin)
    except Exception:
        return 0
    if data.get("stop_hook_active"):
        return 0
    path = data.get("transcript_path")
    if not path:
        return 0

    used_tools = False
    insights_done = False
    changed_code = False
    texts = []  # assistant text blocks, in order
    try:
        with open(path, encoding="utf-8") as fh:
            for line in fh:
                try:
                    entry = json.loads(line)
                except Exception:
                    continue
                msg = entry.get("message") or {}
                if entry.get("type") != "assistant" or not isinstance(msg.get("content"), list):
                    continue
                for block in msg["content"]:
                    if block.get("type") == "tool_use":
                        used_tools = True
                        name = block.get("name")
                        tool_input = block.get("input") or {}
                        file_path = str(tool_input.get("file_path") or tool_input.get("notebook_path") or "")
                        if name == "Skill" and tool_input.get("skill") == "engineering-insights":
                            insights_done = True
                        if name in WRITE_TOOLS:
                            if file_path.endswith("INSIGHTS.md"):
                                insights_done = True
                            elif file_path and not file_path.endswith(".md"):
                                changed_code = True
                    elif block.get("type") == "text":
                        texts.append(block.get("text", ""))
    except OSError:
        return 0

    if not used_tools:
        return 0

    all_text = "\n".join(texts).lower()
    if "no new insights" in all_text:
        insights_done = True
    # The decisions report must be in the final answer, i.e. the last text block.
    last_text = texts[-1].lower() if texts else ""
    decisions_done = (not changed_code) or ("decisions i made" in last_text)

    missing = []
    if not insights_done:
        missing.append(
            "Step 2: run the engineering-insights skill if this task surfaced anything non-obvious (a bug cause, "
            "a trap, code contradicting docs) and record it in the touched module's INSIGHTS.md. A request for "
            "'just an explanation' does not change this. If nothing qualifies, say: no new insights."
        )
    if not decisions_done:
        missing.append(
            "Step 3: you changed code, tests, schema or config. End your final answer with a section "
            "'## Decisions I made' listing every decision you made on your own (limits, rounding, ordering, "
            "defaults, error handling, edge cases), one line each with the reason, or 'none'."
        )
    if not missing:
        return 0

    print(json.dumps({"decision": "block", "reason": "AGENTS.md mandatory steps missing. " + " ".join(missing)}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
