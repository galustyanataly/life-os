import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Dashboard } from "../../src/app/dashboard/Dashboard";
import { lifeOsDb, listContourEntities } from "../../src/app/storage/dexie-bridge";

describe("Stage 24 QuickCaptureBar on Dashboard", () => {
  it("captures an entry into any contour and refreshes counts", async () => {
    await lifeOsDb.delete();
    await lifeOsDb.open();
    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.getByText(/Записей: 0/)).toBeInTheDocument();
    });
    const contourSelect = screen.getByLabelText("Контур для быстрого ввода");
    fireEvent.change(contourSelect, { target: { value: "renovation" } });
    const input = screen.getByPlaceholderText("Быстрая запись в любой контур…");
    fireEvent.change(input, { target: { value: "Проверить грунтовку" } });
    fireEvent.click(screen.getByText("Записать"));
    await waitFor(() => {
      expect(screen.getByText("Сохранено в renovation")).toBeInTheDocument();
      expect(screen.getByText(/Записей: 1/)).toBeInTheDocument();
    });
    const rows = await listContourEntities("renovation");
    expect(rows).toHaveLength(1);
    expect(rows[0]?.title).toBe("Проверить грунтовку");
  });
});
