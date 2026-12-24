import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ContourSummaries } from "../../src/app/contours/ContourSummaries";
import {
  lifeOsDb,
  listContourEntities,
  replaceContourEntities,
} from "../../src/app/storage/dexie-bridge";
import {
  listRecentJournalEntries,
  restoreFromJournalEntry,
} from "../../src/app/storage/journal-manager";

describe("Stage 21 Summaries and Action Journal Restore", () => {
  it("renders finances balance summary", () => {
    render(
      <ContourSummaries
        slug="finances"
        entries={[
          {
            id: "f1",
            slice_id: "finances",
            contour_slug: "finances",
            title: "+5000 ₽",
            notes: "",
            status: "active",
            meta: { amountRub: 5000, txType: "income" },
            updated_at: "2026-12-25T00:00:00.000Z",
          },
          {
            id: "f2",
            slice_id: "finances",
            contour_slug: "finances",
            title: "-1200 ₽",
            notes: "",
            status: "active",
            meta: { amountRub: 1200, txType: "expense" },
            updated_at: "2026-12-25T00:00:00.000Z",
          },
        ]}
      />,
    );
    expect(screen.getByText(/Баланс: 3800 ₽/)).toBeInTheDocument();
  });

  it("restores previous state from system_action_journal", async () => {
    await lifeOsDb.delete();
    await lifeOsDb.open();
    const row = {
      id: "shop-1",
      slice_id: "shopping",
      contour_slug: "shopping",
      title: "Грунтовка",
      notes: "",
      status: "active" as const,
      updated_at: new Date().toISOString(),
    };
    await replaceContourEntities("shopping", [], [row], "create", row.id);
    const journal = await listRecentJournalEntries("shopping", 5);
    expect(journal).toHaveLength(1);
    const restoredCount = await restoreFromJournalEntry(journal[0]!);
    expect(restoredCount).toBe(0);
    const after = await listContourEntities("shopping");
    expect(after).toHaveLength(0);
  });
});
