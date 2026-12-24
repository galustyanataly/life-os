import { useMemo } from "react";
import type { SliceEntityRecord } from "../storage/dexie-bridge";

export interface NutritionSummaryProps {
  entries: SliceEntityRecord[];
}

export function NutritionSummary({ entries }: NutritionSummaryProps) {
  const stats = useMemo(() => {
    let kcalSum = 0;
    let mealsCount = 0;
    let cheatMeals = 0;
    const cycles = new Set<string>();
    for (const item of entries) {
      const rawKcal = item.meta?.kcal;
      if (typeof rawKcal === "number" && Number.isFinite(rawKcal)) {
        kcalSum += rawKcal;
      }
      mealsCount += 1;
      if (item.meta?.cheatDay === true) {
        cheatMeals += 1;
      }
      if (typeof item.meta?.cycle === "string" && item.meta.cycle) {
        cycles.add(item.meta.cycle);
      }
    }
    const minTarget = 1200;
    const maxTarget = 1300;
    const deltaToMin = minTarget - kcalSum;
    const deltaToMax = maxTarget - kcalSum;
    let bandLabel = "В коридоре 1 200–1 300";
    if (kcalSum < minTarget) {
      bandLabel = `Ниже коридора на ${deltaToMin} ккал`;
    } else if (kcalSum > maxTarget) {
      bandLabel = `Выше коридора на ${Math.abs(deltaToMax)} ккал`;
    }
    return {
      kcalSum,
      mealsCount,
      cheatMeals,
      cyclesLabel: cycles.size > 0 ? Array.from(cycles).join(", ") : "4d/14d",
      bandLabel,
    };
  }, [entries]);

  return (
    <div className="domain-panel" aria-label="Сводка рациона">
      <strong>Сводка питания · {stats.bandLabel}</strong>
      <div className="muted" style={{ marginTop: 4 }}>
        Итого: {stats.kcalSum} ккал · приёмов: {stats.mealsCount} · чит-милов: {stats.cheatMeals} ·
        цикл: {stats.cyclesLabel}
      </div>
    </div>
  );
}
