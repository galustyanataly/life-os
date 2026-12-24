# ADR-043 — Этап 17: сквозной Dexie v4, Outbox, быстрые пресеты и AES-GCM снапшоты

- `ContourWorkspace` переведён с `localStorage` на `slice_entities` + `system_action_journal` + `system_outbox_queue`.
- Добавлены доменные пресеты для `nutrition`, `renovation`, `pets`, `vehicle`, `finances` и импорт/экспорт JSON.
- Добавлен модуль `drive-snapshot.ts` (PBKDF2 + AES-256-GCM + SHA-256 проверка целостности для восстановления).
