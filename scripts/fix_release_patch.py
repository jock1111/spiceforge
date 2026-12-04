from pathlib import Path

path = Path("scripts/v103_patch.py")
text = path.read_text(encoding="utf-8")
start_marker = "# 5. Explicit release channel; unverified builds stay experimental."
end_marker = "# Version and changelog."
start = text.index(start_marker)
end = text.index(end_marker)
text = text[:start] + text[end:]
path.write_text(text, encoding="utf-8", newline="")
print("release workflow patch removed (already applied on main)")
