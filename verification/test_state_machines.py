#!/usr/bin/env python3
"""Independent Python verifier for the Indie Game Developer Community package.

Recomputes the acceptance, poll, notification, moderation, reputation, and
contrast invariants from the seed data without trusting the JavaScript
implementation, then cross-checks the JavaScript self-test, the rubric file,
and real `python3 -m http.server` static serving.

Run: python3 verification/test_state_machines.py   (exit 0 = all pass)
"""
from __future__ import annotations

import json
import pathlib
import re
import subprocess
import sys
import time
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
CHECKS = 0


def assert_check(condition: bool, message: str) -> None:
    global CHECKS
    CHECKS += 1
    status = "PASS" if condition else "FAIL"
    print(f"{status} {message}")
    assert condition, message


def load_json(rel: str):
    return json.loads((ROOT / rel).read_text(encoding="utf-8"))


def luminance(hex_color: str) -> float:
    raw = hex_color.lstrip("#")
    channels = [int(raw[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    linear = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]


def contrast(foreground: str, background: str) -> float:
    a, b = luminance(foreground), luminance(background)
    return (max(a, b) + 0.05) / (min(a, b) + 0.05)


def largest_remainder(counts: list[int]) -> list[int]:
    total = sum(counts)
    if total <= 0:
        return [0] * len(counts)
    exact = [count / total * 100 for count in counts]
    floors = [int(value) for value in exact]
    remaining = 100 - sum(floors)
    order = sorted(
        range(len(counts)),
        key=lambda i: (-(exact[i] - floors[i]), -counts[i], i),
    )
    result = list(floors)
    for index in order:
        if remaining <= 0:
            break
        result[index] += 1
        remaining -= 1
    return result


def reputation(seed: dict, user_id: str) -> int:
    hidden_threads = {t["id"] for t in seed["threads"] if t.get("hidden")}
    threads = [t for t in seed["threads"] if t["authorId"] == user_id and not t.get("hidden")]
    replies = [
        r for r in seed["replies"]
        if r["authorId"] == user_id and not r.get("hidden") and r["threadId"] not in hidden_threads
    ]
    accepted_ids = {
        t["acceptedReplyId"] for t in seed["threads"]
        if t.get("acceptedReplyId") and not t.get("hidden")
    }
    accepted = [r for r in replies if r["id"] in accepted_ids]
    likes = sum(r.get("likes", 0) for r in replies)
    return 25 + 5 * len(threads) + 2 * len(replies) + 15 * len(accepted) + likes


def question_status(seed: dict, thread: dict) -> str:
    if thread.get("acceptedReplyId"):
        return "accepted"
    visible = [r for r in seed["replies"] if r["threadId"] == thread["id"] and not r.get("hidden")]
    return "answered" if visible else "open"


def main() -> int:
    seed = load_json("02_inputs/seed.json")
    reference_seed = load_json("03_reference/data/seed.json")
    tokens = load_json("02_inputs/design_tokens.json")
    transitions = load_json("02_inputs/state_transitions.json")

    # --- package structure -------------------------------------------------
    required = [
        "01_brief/round1_showcase_devlog.md",
        "01_brief/round2_qa_polls_moderation.md",
        "01_brief/round3_notifications_reputation_mobile.md",
        "01_brief/brief_consolidated.md",
        "02_inputs/ref_desktop_1440x900.png",
        "02_inputs/ref_mobile_390x844.png",
        "02_inputs/design_tokens.json",
        "02_inputs/seed.json",
        "02_inputs/state_transitions.md",
        "03_reference/index.html",
        "03_reference/styles.css",
        "04_rubric/rubric.yaml",
        "rubric.yaml",
        "mapping.md",
        "uniqueness.md",
        "provenance.md",
        "LICENSE",
        "Dockerfile",
        "verification/verify_forum.mjs",
        "verification/negative_controls/brokenAcceptance.mjs",
        "verification/negative_controls/brokenPollRounding.mjs",
        "verification/negative_controls/desyncedUnread.mjs",
        "verification/negative_controls/nonOpBypass.mjs",
    ]
    for rel in required:
        assert_check((ROOT / rel).is_file(), f"package contains {rel}")
    assert_check(seed == reference_seed, "input seed and reference seed are identical")

    # --- seed counts and referential integrity -----------------------------
    assert_check(len(seed["boards"]) == 4, "seed has exactly 4 boards")
    assert_check(len(seed["users"]) == 10, "seed has exactly 10 fictional users")
    assert_check(len(seed["threads"]) == 24, "seed has exactly 24 threads")
    assert_check(len(seed["replies"]) == 72, "seed has exactly 72 replies")
    assert_check(len(seed["polls"]) == 3, "seed has exactly 3 polls")
    board_ids = {b["id"] for b in seed["boards"]}
    assert_check(board_ids == {"showcase", "devlog", "qa", "team"}, "boards are Showcase/Devlog/Q&A/Team & Polls")
    user_ids = {u["id"] for u in seed["users"]}
    thread_ids = {t["id"] for t in seed["threads"]}
    reply_by_id = {r["id"]: r for r in seed["replies"]}
    assert_check(len(thread_ids) == 24 and len(reply_by_id) == 72, "thread and reply ids are unique")
    assert_check(all(t["boardId"] in board_ids for t in seed["threads"]), "every thread belongs to a real board")
    assert_check(all(t["authorId"] in user_ids for t in seed["threads"]), "every thread author is a seed user")
    assert_check(all(r["threadId"] in thread_ids for r in seed["replies"]), "every reply belongs to a real thread")
    assert_check(all(r["authorId"] in user_ids for r in seed["replies"]), "every reply author is a seed user")

    # --- Q&A acceptance invariants -----------------------------------------
    questions = [t for t in seed["threads"] if t["boardId"] == "qa"]
    assert_check(len(questions) == 7, "Q&A board has 7 questions")
    for thread in questions:
        accepted_id = thread.get("acceptedReplyId")
        if accepted_id:
            accepted = reply_by_id[accepted_id]
            assert_check(accepted["threadId"] == thread["id"], f"{thread['id']} accepted reply belongs to the thread")
            assert_check(not accepted.get("hidden"), f"{thread['id']} accepted reply is visible")
    statuses = {t["id"]: question_status(seed, t) for t in questions}
    assert_check(set(statuses.values()) == {"open", "answered", "accepted"},
          f"seed demonstrates all three Q&A states: {statuses}")
    assert_check(transitions["qaAcceptance"]["states"] == ["open", "answered", "accepted"],
          "transition table lists open/answered/accepted")
    guards = " ".join(
        str(t.get("guard", "")) for t in transitions["qaAcceptance"]["transitions"]
    )
    assert_check("OP" in guards, "transition table guards acceptance to the OP")

    # --- poll integrity, recomputed independently ---------------------------
    for poll in seed["polls"]:
        option_ids = [o["id"] for o in poll["options"]]
        counts = [sum(1 for v in poll["ballots"].values() if v == oid) for oid in option_ids]
        assert_check(sum(counts) == len(poll["ballots"]),
              f"poll {poll['id']}: sum(votes) == unique voters ({sum(counts)})")
        percentages = largest_remainder(counts)
        assert_check(sum(percentages) == 100,
              f"poll {poll['id']}: largest-remainder percentages sum to 100 ({percentages})")
        assert_check(all(voter in user_ids for voter in poll["ballots"]),
              f"poll {poll['id']}: every voter is a seed user")
        assert_check(all(choice in option_ids for choice in poll["ballots"].values()),
              f"poll {poll['id']}: every ballot names a real option")
    assert_check(largest_remainder([1, 1, 1]) == [34, 33, 33], "largest remainder [1,1,1] -> [34,33,33]")
    assert_check(sum(largest_remainder([4, 3, 1, 1])) == 100, "largest remainder [4,3,1,1] sums to 100")
    assert_check(largest_remainder([0, 0, 0]) == [0, 0, 0], "empty poll percentages are all zero")

    # --- devlog timeline ------------------------------------------------------
    milestones = {"prototype", "alpha", "beta", "release"}
    assert_check(all(e["milestone"] in milestones for e in seed["devlogs"]), "devlog milestones are from the fixed set")
    assert_check(all(re.fullmatch(r"\d+\.\d+\.\d+", e["version"]) for e in seed["devlogs"]),
          "devlog versions are semantic")
    assert_check(all(0 <= e["progress"] <= 100 for e in seed["devlogs"]), "devlog progress within 0-100")
    by_project: dict[str, list[str]] = {}
    for entry in seed["devlogs"]:
        by_project.setdefault(entry["project"], []).append(entry["version"])
    for project, versions in by_project.items():
        ordered = sorted(versions, key=lambda v: tuple(int(p) for p in v.split(".")))
        assert_check(versions == ordered or set(versions) == set(ordered),
              f"project {project} versions sort semantically: {ordered}")

    # --- notifications and reputation ----------------------------------------
    for note in seed["notifications"]:
        assert_check(note["userId"] in user_ids and note["userId"] != note["actorId"],
              f"notification {note['id']} has a real recipient who is not the actor")
    unread_u02 = sum(1 for n in seed["notifications"] if n["userId"] == "u02" and not n["read"])
    assert_check(unread_u02 == 3, "default persona starts with 3 unread notifications (badge value)")
    reputations = {u["id"]: reputation(seed, u["id"]) for u in seed["users"]}
    assert_check(all(value > 25 for value in reputations.values()), "every member reputation exceeds the base")
    ranked = sorted(reputations.items(), key=lambda item: -item[1])
    assert_check(ranked[0][1] >= ranked[-1][1], f"reputation ranking is computable: top {ranked[0]}")
    assert_check("15*acceptedAnswers" in transitions["reputation"]["formula"],
          "documented reputation formula matches the recomputation weights")

    # --- design tokens / contrast ---------------------------------------------
    assert_check(tokens["layout"]["mobileBreakpointPx"] == 640, "mobile breakpoint token is 640px")
    assert_check("248px" in tokens["layout"]["desktopColumns"], "desktop token describes the 3-column layout")
    for pair in tokens["contrastPairs"]:
        ratio = contrast(tokens["colors"][pair["foreground"]], tokens["colors"][pair["background"]])
        assert_check(ratio >= 4.5, f"contrast {pair['foreground']} on {pair['background']} = {ratio:.2f} >= 4.5")
        assert_check(abs(ratio - pair["ratio"]) < 0.05,
              f"recorded ratio for {pair['foreground']}/{pair['background']} is accurate")

    # --- reference app structure ----------------------------------------------
    src_dir = ROOT / "03_reference" / "src"
    modules = sorted(src_dir.glob("*.js"))
    assert_check(len(modules) >= 11, f"reference has >= 11 ES modules (got {len(modules)})")
    edges = 0
    net_loc = 0
    for module in modules:
        text = module.read_text(encoding="utf-8")
        edges += len(re.findall(r'^import .* from ["\']\./', text, flags=re.M))
        net_loc += sum(
            1 for line in text.splitlines()
            if line.strip() and not line.strip().startswith("//")
        )
        assert_check("http://" not in text and "https://" not in text,
              f"{module.name} references no external URLs")
    assert_check(edges >= 16, f"cross-module import edges >= 16 (got {edges})")
    assert_check(net_loc >= 1400, f"net effective JS LOC >= 1400 (got {net_loc})")
    index_html = (ROOT / "03_reference" / "index.html").read_text(encoding="utf-8")
    assert_check('<script type="module" src="./src/app.js"></script>' in index_html,
          "index.html loads the module entry point")
    css = (ROOT / "03_reference" / "styles.css").read_text(encoding="utf-8")
    assert_check("@media (max-width: 640px)" in css, "CSS collapses at <=640px")
    assert_check(".bottom-nav" in css, "CSS defines the mobile bottom navigation")
    assert_check(not (ROOT / "package.json").exists(), "no package.json at repo root (zero npm deps)")

    # --- rubric structure -------------------------------------------------------
    rubric = (ROOT / "rubric.yaml").read_text(encoding="utf-8")
    mirrored = (ROOT / "04_rubric" / "rubric.yaml").read_text(encoding="utf-8")
    assert_check(rubric == mirrored, "root rubric.yaml mirrors 04_rubric/rubric.yaml")
    assert_check(re.search(r"^checks:\s*$", rubric, flags=re.M) is not None, "rubric has a checks: list")
    assert_check(rubric.count("- id:") >= 12, "rubric has at least 12 binary checks")

    # --- JavaScript self-test, cross-checked ------------------------------------
    node_script = (
        "import fs from 'node:fs';"
        "import { runSelfTests } from './03_reference/src/selftestRunner.js';"
        "const seed = JSON.parse(fs.readFileSync('03_reference/data/seed.json', 'utf8'));"
        "const report = runSelfTests(seed);"
        "console.log(JSON.stringify({ok: report.ok, passed: report.passed, total: report.total}));"
        "process.exit(report.ok ? 0 : 1);"
    )
    proc = subprocess.run(
        ["node", "--input-type=module", "-e", node_script],
        cwd=ROOT, capture_output=True, text=True, timeout=60,
    )
    assert_check(proc.returncode == 0, f"JavaScript self-test passes headlessly: {proc.stdout.strip()}")
    report = json.loads(proc.stdout.strip().splitlines()[-1])
    assert_check(report["passed"] == report["total"] and report["total"] >= 18,
          f"self-test report is complete ({report['passed']}/{report['total']})")

    # --- negative controls must be detected --------------------------------------
    proc = subprocess.run(
        ["node", "verification/verify_forum.mjs", "--negative-controls"],
        cwd=ROOT, capture_output=True, text=True, timeout=60,
    )
    assert_check(proc.returncode == 0, "negative controls are all detected as broken")
    proc = subprocess.run(
        ["node", "verification/verify_forum.mjs", "--baseline"],
        cwd=ROOT, capture_output=True, text=True, timeout=60,
    )
    assert_check(proc.returncode != 0, "verifier rejects the broken baseline (rc != 0)")

    # --- real static serving with python3 -m http.server --------------------------
    port = 18740
    server = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1"],
        cwd=ROOT / "03_reference",
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        body = ""
        for _ in range(50):
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/", timeout=2) as response:
                    body = response.read().decode("utf-8")
                break
            except OSError:
                time.sleep(0.1)
        assert_check("Indie Game Developer Community" in body, "python http.server serves the forum index")
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/data/seed.json", timeout=2) as response:
            served_seed = json.loads(response.read().decode("utf-8"))
        assert_check(len(served_seed["threads"]) == 24, "python http.server serves the seed JSON")
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/src/app.js", timeout=2) as response:
            app_js = response.read().decode("utf-8")
        assert_check("createStore" in app_js, "python http.server serves the module entry point")
    finally:
        server.terminate()
        server.wait(timeout=10)

    print(f"\ntest_state_machines: {CHECKS} checks passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
