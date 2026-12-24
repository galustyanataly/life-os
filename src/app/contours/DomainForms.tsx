import { useState } from "react";

export interface DomainDraft {
  title: string;
  notes: string;
  meta: Record<string, string | number | boolean>;
}

export function DomainForms({
  slug,
  onCreateDraft,
}: {
  slug: string;
  onCreateDraft: (draft: DomainDraft) => Promise<void>;
}) {
  const [mealSlot, setMealSlot] = useState("Завтрак (дома)");
  const [kcal, setKcal] = useState("320");
  const [cycle, setCycle] = useState("4d/14d");
  const [cheatDay, setCheatDay] = useState(false);

  const [room, setRoom] = useState("Кухня");
  const [material, setMaterial] = useState("NCS S1502Y50R");
  const [areaM2, setAreaM2] = useState("3.0");

  const [mileage, setMileage] = useState("");
  const [serviceNote, setServiceNote] = useState("Регламент ТО");

  const [petNote, setPetNote] = useState("Корм + наполнитель");

  if (slug === "nutrition") {
    return (
      <div className="domain-panel">
        <strong>Питание: рацион 1 200–1 300 ккал</strong>
        <div className="domain-grid">
          <select
            className="select"
            value={mealSlot}
            onChange={(e) => setMealSlot(e.target.value)}
            aria-label="Приём пищи"
          >
            <option value="Завтрак (дома)">Завтрак (дома)</option>
            <option value="Обед (на работе)">Обед (на работе)</option>
            <option value="Ужин (дома)">Ужин (дома)</option>
            <option value="Перекус 1">Перекус 1</option>
            <option value="Перекус 2">Перекус 2</option>
          </select>
          <input
            className="input"
            type="number"
            min={0}
            max={2500}
            value={kcal}
            onChange={(e) => setKcal(e.target.value)}
            placeholder="Ккал"
          />
          <select
            className="select"
            value={cycle}
            onChange={(e) => setCycle(e.target.value)}
            aria-label="Цикл"
          >
            <option value="4d/14d">Цикл 4/14 дней</option>
            <option value="14d">Цикл 14 дней</option>
          </select>
          <label style={{ display: "flex", alignItems: "center", gap: 6, minHeight: 44 }}>
            <input
              type="checkbox"
              checked={cheatDay}
              onChange={(e) => setCheatDay(e.target.checked)}
            />
            <span>Выходной чит-мил</span>
          </label>
          <button
            className="button button-primary"
            type="button"
            onClick={() =>
              onCreateDraft({
                title: `${mealSlot} · ${Number(kcal) || 0} ккал`,
                notes: `Цикл: ${cycle}${cheatDay ? " · выходной чит-мил" : ""}`,
                meta: { kcal: Number(kcal) || 0, cycle, cheatDay },
              })
            }
          >
            Записать приём
          </button>
        </div>
      </div>
    );
  }

  if (slug === "renovation") {
    return (
      <div className="domain-panel">
        <strong>Ремонт (Краснодар · 3 м потолки)</strong>
        <div className="domain-grid">
          <select
            className="select"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            aria-label="Зона ремонта"
          >
            <option value="Кухня">Кухня</option>
            <option value="Спальня">Спальня</option>
            <option value="Прихожая (7.6 м²)">Прихожая (7.6 м²)</option>
            <option value="Санузел (4.9 м²)">Санузел (4.9 м²)</option>
            <option value="Балкон (3.3 м²)">Балкон (3.3 м²)</option>
          </select>
          <input
            className="input"
            value={material}
            onChange={(e) => setMaterial(e.target.value)}
            placeholder="Материал / NCS"
          />
          <input
            className="input"
            value={areaM2}
            onChange={(e) => setAreaM2(e.target.value)}
            placeholder="Площадь / объём"
          />
          <button
            className="button button-primary"
            type="button"
            onClick={() =>
              onCreateDraft({
                title: `${room}: ${material}`,
                notes: `Объём/параметры: ${areaM2}`,
                meta: { room, material, areaM2 },
              })
            }
          >
            Добавить этап
          </button>
        </div>
      </div>
    );
  }

  if (slug === "vehicle") {
    return (
      <div className="domain-panel">
        <strong>Автомобиль: ТО и пробег</strong>
        <div className="domain-grid">
          <input
            className="input"
            value={mileage}
            onChange={(e) => setMileage(e.target.value)}
            placeholder="Пробег, км"
          />
          <input
            className="input"
            value={serviceNote}
            onChange={(e) => setServiceNote(e.target.value)}
            placeholder="Регламент"
          />
          <button
            className="button button-primary"
            type="button"
            onClick={() =>
              onCreateDraft({
                title: `${serviceNote} (${mileage || "0"} км)`,
                notes: `Одометр: ${mileage || "не указан"}`,
                meta: { mileage: mileage || "0" },
              })
            }
          >
            Сохранить ТО
          </button>
        </div>
      </div>
    );
  }

  if (slug === "pets") {
    return (
      <div className="domain-panel">
        <strong>Питомцы: Бусинка</strong>
        <div className="domain-grid">
          <input
            className="input"
            value={petNote}
            onChange={(e) => setPetNote(e.target.value)}
            placeholder="Корм, ветпаспорт, лоток"
          />
          <button
            className="button button-primary"
            type="button"
            onClick={() =>
              onCreateDraft({
                title: `Бусинка: ${petNote}`,
                notes: "Уход и контроль остатков",
                meta: { pet: "Бусинка" },
              })
            }
          >
            Записать уход
          </button>
        </div>
      </div>
    );
  }

  return null;
}
