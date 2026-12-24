# ADR-045 — Этап 19: дедупликация Outbox, ретраи failed и расширенные доменные формы

- Добавлен `outbox-manager.ts` с подсчётом `pending`/`failed`/`synced`, ретраем `failed` и компакцией дублей по `contour_slug:entity_id`.
- В `DomainForms.tsx` добавлены формы для `finances`, `shopping` и `languages` (RU/EN/AR).
