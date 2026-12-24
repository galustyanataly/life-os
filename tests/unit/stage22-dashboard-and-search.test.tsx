import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Dashboard } from "../../src/app/dashboard/Dashboard";
import { lifeOsDb, replaceContourEntities } from "../../src/app/storage/dexie-bridge";
import { getContourCounts, searchAllEntities } from "../../src/app/storage/global-search";

describe("Stage 22 Dashboard Counters and Global Search", () => {
  it("counts entities per contour and finds matches globally", async () => {
    await lifeOsDb.delete();
    await lifeOsDb.open();
    const row = {
      id: "pet-1",
      slice_id: "pets",
      contour_slug: "pets",
      title: "Бусинка: прививка",
      notes: "ветпаспорт",
      status: "active" as const,
      updated_at: new Date().toISOString(),
    };
    await replaceContourEntities("pets", [], [row], "create", row.id);
    const counts = await getContourCounts();
    expect(counts.pets).toBe(1);
    const found = await searchAllEntities("Бусинка");
    expect(found).toHaveLength(1);
    expect(found[0]?.contour_slug).toBe("pets");
  });

  it("filters contours by group on Dashboard", async () => {
    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    );
    const select = screen.getByLabelText("Группа контуров");
    fireEvent.change(select, { target: { value: "Здоровье" } });
    await waitFor(() => {
      expect(screen.getByText("Здоровье и самочувствие")).toBeInTheDocument();
      expect(screen.queryByText("Финансы")).not.toBeInTheDocument();
    });
  });
});
