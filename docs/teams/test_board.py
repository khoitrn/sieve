"""Run: python3 docs/teams/test_board.py"""
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

with tempfile.TemporaryDirectory() as tmp:
    board = Path(tmp) / "shared/board"
    board.mkdir(parents=True)
    shutil.copy(Path(__file__).with_name("board.py"), board)

    def run(*args):
        return subprocess.run([sys.executable, str(board / "board.py"), *args], capture_output=True, text=True).returncode

    def edit(**change):
        f = board / "T-1.json"
        f.write_text(json.dumps({**json.loads(f.read_text()), **change}))
        return run("check")

    assert run("new", "", "master-plan", "sales", "20 rows", "no contact", "1 hour") == 1, "a job needs a goal"
    assert run("new", "Find 20 buyers", "master-plan", "sales", "20 rows", "no contact", "1 hour") == 0
    assert edit(status="working") == 1, "no work before the read-back"
    assert edit(readback="20 buyers, with links") == 0
    assert edit(status="done", key_findings=["verified: 20 found"], checked_by="sales") == 1, "nobody checks their own work"
    assert edit(checked_by="skeptic") == 0
    assert edit(key_findings=["20 found"]) == 1, "findings need a label"
    assert edit(key_findings=["verified: 20 found"], files=["gone.csv"]) == 1, "files must exist"
    assert edit(files=[], status="blocked") == 1, "a blocked job names who can clear it"
    assert edit(status="working", owner="technical") == 0
    (board / "T-2.json").write_text((board / "T-1.json").read_text().replace("T-1", "T-2"))
    assert run("check") == 1, "one job at a time for technical"
print("board tests passed")
