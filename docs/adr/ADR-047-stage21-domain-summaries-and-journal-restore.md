# ADR-047 — Этап 21: сводки по финансам/ремонту/покупкам и откат по журналу действий

- Добавлен `ContourSummaries.tsx` с агрегацией баланса (`finances`), этапов по зонам (`renovation`) и каналов закупки (`shopping`).
- Добавлен `journal-manager.ts` и раскрываемый блок журнала в `VaultOutboxPanel.tsx` с откатом состояния контура до выбранной записи `system_action_journal`.
