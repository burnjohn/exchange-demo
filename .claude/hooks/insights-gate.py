#!/usr/bin/env python3
"""Stop hook: before a session ends, make sure the agent either recorded insights
(engineering-insights skill) or explicitly said there are none.

Deterministic gate for AGENTS.md step 2. It blocks the stop once with a reason;
it never blocks twice in a row (stop_hook_active) and ignores sessions that used no tools.
"""
import json
import sys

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
    ran_skill = False
    said_none = False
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
                        tool_input = block.get("input") or {}
                        if block.get("name") == "Skill" and tool_input.get("skill") == "engineering-insights":
                            ran_skill = True
                        # Writing an INSIGHTS.md directly also satisfies the gate.
                        if block.get("name") in ("Edit", "Write", "MultiEdit") and \
                                str(tool_input.get("file_path", "")).endswith("INSIGHTS.md"):
                            ran_skill = True
                    elif block.get("type") == "text" and "no new insights" in block.get("text", "").lower():
                        said_none = True
    except OSError:
        return 0

    if not used_tools or ran_skill or said_none:
        return 0

    print(json.dumps({
        "decision": "block",
        "reason": (
            "AGENTS.md step 2: before finishing, run the engineering-insights skill if this task surfaced "
            "anything non-obvious (a bug cause, a trap, code contradicting docs) and record it in the touched "
            "module's INSIGHTS.md. A request for 'just an explanation' does not change this. "
            "If nothing qualifies, end your answer with the words: no new insights."
        ),
    }))
    return 0

if __name__ == "__main__":
    sys.exit(main())
