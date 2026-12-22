"""The shared board: one small JSON file per job, T-<number>.json, next to this script.

  python3 board.py            show open jobs
  python3 board.py check      find entries that break the rules (do this before you finish)
  python3 board.py new "goal" from owner "done when" "limits" "budget"

One file per job, because two teams saving one big file would erase each other's work.
Only the current owner edits a job.
"""
import json
import sys
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parents[1]
STATUS = {"open", "working", "blocked", "done", "stopped"}
LABELS = ("verified: ", "reported: ", "guess: ")
WIP = {"master-plan": 2, "research": 2, "sales": 2, "technical": 1, "sieve": 1}
FIELDS = {"id", "goal", "from", "owner", "done_when", "limits", "budget", "status", "readback",
          "key_findings", "files", "blockers", "checked_by", "next_owner", "updated"}


def problems(job, name):
    if set(job) != FIELDS:
        return [f"fields must be exactly: {', '.join(sorted(FIELDS))}"]
    out = [f"{f} is empty" for f in ("goal", "from", "done_when", "limits", "budget") if not job[f]]
    if job["id"] != name:
        out.append("id must match the file name")
    if job["owner"] not in WIP:
        out.append(f"owner must be one of: {', '.join(WIP)}")
    if job["status"] not in STATUS:
        out.append(f"status must be one of: {', '.join(sorted(STATUS))}")
    if job["status"] in {"working", "done"} and not job["readback"]:
        out.append("repeat the goal and done_when in readback before you start")
    if job["status"] == "blocked" and not (job["blockers"] and job["next_owner"]):
        out.append("say what blocks you and who can clear it (blockers, next_owner)")
    if job["status"] == "done":
        if not job["key_findings"]:
            out.append("done needs key_findings")
        if not job["checked_by"] or job["checked_by"] == job["owner"]:
            out.append("someone or something other than the owner must check it (checked_by: a script, a member or a team)")
    if len(job["key_findings"]) > 5 or any(len(k) > 240 for k in job["key_findings"]):
        out.append("at most 5 key_findings of 240 characters. Put the rest in a file")
    if any(not k.startswith(LABELS) for k in job["key_findings"]):
        out.append("start each key finding with verified:, reported: or guess:")
    out += [f"file not found: {f}" for f in job["files"] if not f.startswith("https://") and not (PROJECT / f).exists()]
    return out


def load():
    jobs, bad = {}, {}
    for f in sorted(HERE.glob("T-*.json"), key=lambda p: int(p.stem[2:])):
        try:
            jobs[f.stem] = json.loads(f.read_text())
            found = problems(jobs[f.stem], f.stem)
        except (ValueError, TypeError) as e:
            found = [f"can't be read: {e}"]
        if found:
            bad[f.stem] = found
    for team, limit in WIP.items():
        n = sum(j.get("owner") == team and j.get("status") == "working" for j in jobs.values())
        if n > limit:
            bad[team] = [f"{n} jobs working, the limit is {limit}. Finish or set one back to open"]
    return jobs, bad


def main(args):
    if args[:1] == ["new"] and len(args) == 7:
        n = max([int(p.stem[2:]) for p in HERE.glob("T-*.json")], default=0) + 1
        job = dict(id=f"T-{n}", goal=args[1], **{"from": args[2]}, owner=args[3], done_when=args[4], limits=args[5], budget=args[6],
                   status="open", readback="", key_findings=[], files=[], blockers="", checked_by="", next_owner="", updated=str(date.today()))
        found = problems(job, job["id"])
        if found:
            print("\n".join(found))
            return 1
        with (HERE / f"T-{n}.json").open("x") as f:  # "x": never write over another team's job
            f.write(json.dumps(job, indent=2) + "\n")
        print(f"made T-{n}")
        return 0
    if args not in ([], ["check"]):
        print(__doc__)
        return 1
    jobs, bad = load()
    if not args:
        for j in jobs.values():
            if j.get("status") not in {"done", "stopped"}:
                print(f"{j.get('id')} | {j.get('status')} | {j.get('owner')} | {j.get('goal')} | {j.get('blockers') or '-'}")
    for name, found in bad.items():
        print("\n".join(f"FIX {name}: {p}" for p in found))
    if not bad:
        print("board ok")
    return bool(bad)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
