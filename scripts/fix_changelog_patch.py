from pathlib import Path

path = Path("scripts/v103_patch.py")
text = path.read_text(encoding="utf-8")
old = '''replace(
    "CHANGELOG.md",
    "[Unreleased]: https://github.com/jock1111/spiceforge/compare/v1.0.0...HEAD",
    "[Unreleased]: https://github.com/jock1111/spiceforge/compare/v1.0.3...HEAD\\n[1.0.3]: https://github.com/jock1111/spiceforge/releases/tag/v1.0.3",
)'''
new = '''text = read("CHANGELOG.md")
text = re.sub(
    r"(?m)^\\[Unreleased\\]: .*$",
    "[Unreleased]: https://github.com/jock1111/spiceforge/compare/v1.0.3...HEAD\\n[1.0.3]: https://github.com/jock1111/spiceforge/releases/tag/v1.0.3",
    text,
    count=1,
)
write("CHANGELOG.md", text)'''
assert old in text, "expected changelog link block not found"
path.write_text(text.replace(old, new, 1), encoding="utf-8", newline="")
print("changelog patch fixed")
