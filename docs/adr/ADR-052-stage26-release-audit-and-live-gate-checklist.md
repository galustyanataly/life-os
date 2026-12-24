# ADR-052 — Этап 26: релизный аудит и чек-лист live-гейта

- Добавлен `release-audit.ts` с проверкой 28 контуров, таблиц Dexie v4, состояния `drive.file` и standalone-режима iOS Safari.
- Добавлен `ReleaseAuditPanel.tsx` на `Dashboard.tsx` для ручной проверки OAuth Client ID и фиксации пунктов, требующих проверки на устройстве.
