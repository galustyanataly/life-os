# Life OS v1.1.4 — Release Readiness & Final Audit Checklist (Stage 14)

## 1. Platform & Budget Policy (0 ₽)

- Extra infrastructure & hosting budget: `0 ₽` (GitHub Pages + Google Drive `drive.file` within account quota).
- Default iPhone target: **PWA** (Add to Home Screen in Safari).
- Optional macOS target: local container (e.g. Tauri) **after** v1.1.4 core stages are complete, without paid store accounts.

## 2. Automated Gates (Stage 13 Baseline)

- `prettier --write .` / `prettier --check .`
- `tsc --noEmit` (`strict: true`)
- `eslint .`
- `vitest run`
- `vite build`

## 3. Dependency Audit Commands (Run Locally)

```bash
npm audit --omit=dev
npm audit --json | head -c 2000
```

## 4. Cleanup Commands (After Manual Confirmation)

```bash
ls -la ~/Downloads/life-os-stage*
# Remove superseded stage folders only after backing up your final branch/archive:
# rm -rf ~/Downloads/life-os-stage8 ~/Downloads/life-os-stage9 ~/Downloads/life-os-stage10 ~/Downloads/life-os-stage11 ~/Downloads/life-os-stage12
```

## 5. Manual Live-Gate Checklist (Required Before "Ready" Claim)

- [ ] Real Google OAuth & Picker session with `drive.file` scope.
- [ ] Network error handling (`403`, `429`, timeouts) and token reconnect flow.
- [ ] Cross-device restore from encrypted snapshot manifest + SHA-256 verification.
- [ ] iPhone Safari PWA standalone launch, IndexedDB persistence across reloads, and offline shell check.
