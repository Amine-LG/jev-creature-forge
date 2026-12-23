"""The documents keep up with the app: the list of questions is what the code would ask, and no link is dead."""
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]


def test_the_list_of_questions_is_what_the_code_asks():
    made = subprocess.run([sys.executable, str(ROOT / "tools/docs/questions.py")], capture_output=True, text=True, encoding="utf-8", check=True).stdout
    assert (ROOT / "docs/questions.md").read_text("utf-8") == made, "Write it again: python tools/docs/questions.py > docs/questions.md"


def anchors(page: Path) -> set[str]:
    """The names GitHub gives the headings of a page."""
    return {re.sub(r"[^\w\- ]", "", h.strip().lower()).replace(" ", "-") for h in re.findall(r"^#+ (.+)$", page.read_text("utf-8"), re.M)}


def test_every_link_in_every_document_leads_somewhere():
    pages = [*ROOT.glob("*.md"), *(p for folder in ("docs", "examples", "static", "tests", "tools", "library", "scripts", "backend") for p in (ROOT / folder).rglob("*.md"))]
    dead = []
    for page in pages:
        if "vendor" in page.parts: continue
        text = re.sub(r"```.*?```|`[^`\n]*`", "", page.read_text("utf-8"), flags=re.S)
        for link in re.findall(r"\]\(<?([^)>\s]+)", text) + re.findall(r"(?:src|href)=\"([^\"]+)\"", text):
            if re.match(r"[a-z]+:", link): continue                     # the web and mail are not looked at
            path, _, part = link.partition("#"); target = (page.parent / unquote(path)).resolve() if path else page
            if not target.exists() or part and target.suffix == ".md" and part not in anchors(target): dead.append(f"{page.relative_to(ROOT).as_posix()}: {link}")
    assert not dead
