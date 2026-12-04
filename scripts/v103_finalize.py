from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def edit(path, old, new):
    target = ROOT / path
    text = target.read_text(encoding="utf-8")
    assert old in text, f"missing snippet in {path}: {old[:100]!r}"
    target.write_text(text.replace(old, new, 1), encoding="utf-8", newline="")


edit(
    "src/engine/apply.ts",
    '''    lastUrl = url;
    applySettings(settings);
    options.onChange?.();''',
    '''    lastUrl = url;
    // The artwork changed, not the palette. Rebuilding the full stylesheet here
    // would recalculate every theme token on each song change.
    updateBackdrop(settings, resolveTheme(settings));
    options.onChange?.();''',
)

edit(
    "tests/powershell-installer.test.ts",
    '''afterAll(async () => {
  if (testRoot) await rm(testRoot, { recursive: true, force: true });
});''',
    '''afterAll(async () => {
  if (testRoot) await rm(testRoot, { recursive: true, force: true });
}, { timeout: 60_000 });''' ,
)

readme = ROOT / "README.md"
text = readme.read_text(encoding="utf-8")
assert "v1.0.2 is an experimental prerelease" in text
text = text.replace("v1.0.2 is an experimental prerelease", "v1.0.3 is an experimental prerelease", 1)
assert "**123 Bun tests** across 12 files" in text
text = text.replace("**123 Bun tests** across 12 files", "**131 Bun tests** across 13 files", 1)
readme.write_text(text, encoding="utf-8", newline="")

print("v1.0.3 finalization applied")
