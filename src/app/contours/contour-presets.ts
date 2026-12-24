export interface ContourPresetField {
  readonly key: string;
  readonly label: string;
  readonly placeholder: string;
  readonly defaultValue: string;
}

export interface ContourPreset {
  readonly quickTemplates: readonly {
    readonly title: string;
    readonly notes: string;
    readonly meta?: Record<string, string | number | boolean>;
  }[];
  readonly fields: readonly ContourPresetField[];
  readonly dailyTargetHint?: string;
}

const DEFAULT_PRESET: ContourPreset = {
  quickTemplates: [
    { title: "Приоритет дня", notes: "Ключевое действие без распыления" },
    { title: "Ревизия контура", notes: "Проверка статусов и актуальности" },
  ],
  fields: [
    { key: "context", label: "Контекст", placeholder: "Дом / Работа / Выезд", defaultValue: "Дом" },
  ],
};

export const CONTOUR_PRESETS: Record<string, ContourPreset> = {
  nutrition: {
    dailyTargetHint:
      "Целевой коридор: 1 200–1 300 ккал/сут · 3 приёма + 1–2 перекуса · цикл 4/14 дней · 1 выходной чит-мил",
    quickTemplates: [
      {
        title: "Завтрак (дома)",
        notes: "320 ккал · белок 24 г · цикл 4/14",
        meta: { kcal: 320, cycle: "4d/14d" },
      },
      {
        title: "Обед (на работе)",
        notes: "420 ккал · домашний контейнер",
        meta: { kcal: 420, slot: "lunch" },
      },
      {
        title: "Ужин (дома)",
        notes: "380 ккал · лёгкий белок + овощи",
        meta: { kcal: 380, slot: "dinner" },
      },
      { title: "Перекус", notes: "120 ккал · 1–2 в день", meta: { kcal: 120, slot: "snack" } },
    ],
    fields: [
      { key: "kcal", label: "Ккал", placeholder: "350", defaultValue: "0" },
      { key: "cycle", label: "Цикл", placeholder: "4d / 14d", defaultValue: "4d" },
    ],
  },
  renovation: {
    dailyTargetHint:
      "Краснодар · 3 м потолки · NCS S0502Y50R / S1502Y50R · Дуб Кваззар · ALLCER SPC",
    quickTemplates: [
      { title: "Кухня: 2-й слой и лак", notes: "NCS S1502Y50R + матовый акрил-уретановый лак" },
      {
        title: "Санузел: панели ALLCER SPC",
        notes: "Ниша под стиральную/сушильную 60×45 и лоток Бусинки",
      },
      { title: "Прихожая и плинтусы", notes: "Дюрополимер вместо наличников" },
    ],
    fields: [
      {
        key: "room",
        label: "Зона",
        placeholder: "Кухня / Спальня / Санузел",
        defaultValue: "Кухня",
      },
      {
        key: "finish",
        label: "Материал",
        placeholder: "NCS / Ламинат / SPC",
        defaultValue: "NCS S0502Y50R",
      },
    ],
  },
  pets: {
    dailyTargetHint: "Бусинка · ветпаспорт, рацион, наполнитель и уход",
    quickTemplates: [
      { title: "Корм и порции", notes: "Проверка остатков и графика кормления" },
      { title: "Наполнитель и лоток", notes: "Ревизия зоны в санузле" },
    ],
    fields: [{ key: "pet", label: "Питомец", placeholder: "Бусинка", defaultValue: "Бусинка" }],
  },
  vehicle: {
    dailyTargetHint: "ТО, пробег, жидкости и регламенты",
    quickTemplates: [
      { title: "Плановое ТО", notes: "Масло, фильтры, диагностика" },
      { title: "Контроль пробега", notes: "Фиксация текущего одометра" },
    ],
    fields: [{ key: "mileage", label: "Пробег (км)", placeholder: "0", defaultValue: "" }],
  },
  finances: {
    dailyTargetHint: "Бюджет 0 ₽ на платформу · счета, лимиты, списания",
    quickTemplates: [
      { title: "Ежедневные списания", notes: "Сверка чеков и переводов" },
      { title: "Резерв и налоги", notes: "Контроль обязательных платежей" },
    ],
    fields: [
      { key: "account", label: "Счёт", placeholder: "Карта / Наличные", defaultValue: "Основной" },
    ],
  },
};

export function getContourPreset(slug: string): ContourPreset {
  return CONTOUR_PRESETS[slug] ?? DEFAULT_PRESET;
}
