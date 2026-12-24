# ADR-050 — Этап 24: быстрый ввод в любой контур с главной

- Добавлен `QuickCaptureBar.tsx` для создания записи в любой из 28 контуров прямо с `Dashboard` без перехода внутрь.
- Запись идёт через `replaceContourEntities` (Dexie v4 + `system_action_journal` + `system_outbox_queue`) и сразу обновляет счётчики контуров и `SystemStatusBar`.
