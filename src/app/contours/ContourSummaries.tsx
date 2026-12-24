import { useMemo } from "react";
import type { SliceEntityRecord } from "../storage/dexie-bridge";

export interface ContourSummariesProps {
  slug: string;
  entries: SliceEntityRecord[];
}

export function ContourSummaries({ slug, entries }: ContourSummariesProps) {
  const financeStats = useMemo(() => {
    if (slug !== "finances") return null;
    let income = 0;
    let expense = 0;
    for (const item of entries) {
      const raw = item.meta?.amountRub;
      const amount = typeof raw === "number" && Number.isFinite(raw) ? raw : 0;
      if (item.meta?.txType === "income") {
        income += amount;
      } else {
        expense += amount;
      }
    }
    return { income, expense, balance: income - expense, count: entries.length };
  }, [slug, entries]);

  const renovationStats = useMemo(() => {
    if (slug !== "renovation") return null;
    const byRoom = new Map<string, number>();
    let doneCount = 0;
    for (const item of entries) {
      if (item.status === "done") doneCount += 1;
      const room =
        typeof item.meta?.room === "string" && item.meta.room ? item.meta.room : "Прочее";
      byRoom.set(room, (byRoom.get(room) ?? 0) + 1);
    }
    const roomsSummary = Array.from(byRoom.entries())
      .map(([room, count]) => `${room}: ${count}`)
      .join(" · ");
    return { total: entries.length, doneCount, roomsSummary: roomsSummary || "Нет этапов" };
  }, [slug, entries]);

  const shoppingStats = useMemo(() => {
    if (slug !== "shopping") return null;
    const byChannel = new Map<string, number>();
    let activeCount = 0;
    for (const item of entries) {
      if (item.status !== "done") activeCount += 1;
      const channel =
        typeof item.meta?.channel === "string" && item.meta.channel
          ? item.meta.channel
          : "Без канала";
      byChannel.set(channel, (byChannel.get(channel) ?? 0) + 1);
    }
    const channelsSummary = Array.from(byChannel.entries())
      .map(([ch, count]) => `${ch}: ${count}`)
      .join(" · ");
    return {
      total: entries.length,
      activeCount,
      channelsSummary: channelsSummary || "Список пуст",
    };
  }, [slug, entries]);

  if (financeStats) {
    return (
      <div className="domain-panel" aria-label="Сводка финансов">
        <strong>Сводка финансов · Баланс: {financeStats.balance} ₽</strong>
        <div className="muted" style={{ marginTop: 4 }}>
          Доходы: +{financeStats.income} ₽ · Расходы: -{financeStats.expense} ₽ · операций:{" "}
          {financeStats.count}
        </div>
      </div>
    );
  }

  if (renovationStats) {
    return (
      <div className="domain-panel" aria-label="Сводка ремонта">
        <strong>
          Сводка ремонта · Готово {renovationStats.doneCount} из {renovationStats.total}
        </strong>
        <div className="muted" style={{ marginTop: 4 }}>
          По зонам: {renovationStats.roomsSummary}
        </div>
      </div>
    );
  }

  if (shoppingStats) {
    return (
      <div className="domain-panel" aria-label="Сводка покупок">
        <strong>
          Сводка покупок · Осталось купить: {shoppingStats.activeCount} из {shoppingStats.total}
        </strong>
        <div className="muted" style={{ marginTop: 4 }}>
          По каналам: {shoppingStats.channelsSummary}
        </div>
      </div>
    );
  }

  return null;
}
