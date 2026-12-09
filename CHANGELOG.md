# Changelog

## Unreleased

### Added
- `projects/dexity-promo/`: 59-second 16:9 SaaS ad made with the `saas-animation` skill (animation page, ElevenLabs voice script, synthesised music, mix, asset-rights and credits notes).
- `projects/cinematic-3d/`: 18-second Blender film "Monolith Field" with scene, sound and encode scripts.
- `docs/saas-animation.md`: how to make SaaS ads and 3D films, and how they differ from the main pipeline.
- Samples: `dexity-promo.mp4`, `monolith-field.mp4`, `harness-engineering.mp4`; storyboard `examples/storyboards/harness-engineering.json`.
- Removed: internal reports (`docs/audit.md`, `docs/benchmarks.md`) and test-run entries from `learnings`.
- `CONTRIBUTING.md`, `SECURITY.md`, `.editorconfig`, issue and pull request templates, and a lint job in CI.

### Changed
- README cut from 790 to under 200 lines. Setup, usage and reference material moved to `docs/setup.md`, `docs/usage.md` and `docs/reference.md`; quick fixes merged into `docs/troubleshooting.md`.
- Sample videos section shows a poster for each video.
- `learnings.json` / `learnings.md`: lessons from the harness-engineering reel.

### Fixed
- Removed unused variables and an unused import flagged by Ruff.

## 2026-12-05

- Dev-screen, protocol-map and agent-floor styles; Dexity branding on by default; documentation audit.

## 2026-12-01

- First public version: Claude Code-driven 9:16 video pipeline.
