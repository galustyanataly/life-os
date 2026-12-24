import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SystemStatusBar } from "../../src/app/dashboard/SystemStatusBar";
import { lifeOsDb, replaceContourEntities } from "../../src/app/storage/dexie-bridge";
import { getTodayDigest } from "../../src/app/storage/today-digest";

describe("Stage 23 Today Digest and SystemStatusBar", () => {
  it("aggregates active/done counts and today kcal", async () => {
    await lifeOsDb.delete();
    await lifeOsDb.open();
    const now = new Date().toISOString();
    await replaceContourEntities(
      "nutrition",
      [],
      [
        {
          id: "n-1",
          slice_id: "nutrition",
          contour_slug: "nutrition",
          title: "Завтрак · 350 ккал",
          notes: "",
          status: "active",
          meta: { kcal: 350 },
          updated_at: now,
        },
      ],
      "create",
      "n-1",
    );
    const digest = await getTodayDigest();
    expect(digest.totalEntities).toBe(1);
    expect(digest.activeCount).toBe(1);
    expect(digest.todayKcal).toBe(350);
    render(
      <MemoryRouter>
        <SystemStatusBar />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.getByText(/сегодня: 350 ккал/)).toBeInTheDocument();
    });
  });
});
