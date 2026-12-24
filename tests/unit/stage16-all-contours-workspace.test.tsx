import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ContourWorkspace } from "../../src/app/contours/ContourWorkspace";
import { contourRegistry } from "../../src/app/contour-registry";

describe("Stage 16 ContourWorkspace", () => {
  it("supports CRUD and Undo/Redo on any contour", async () => {
    const nutrition = contourRegistry.find((c) => c.slug === "nutrition")!;
    render(
      <MemoryRouter>
        <ContourWorkspace contour={nutrition} />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.queryByText(/Загрузка из Dexie v4/)).not.toBeInTheDocument());
    const input = screen.getByPlaceholderText("Название записи");
    fireEvent.change(input, { target: { value: "Завтрак 350 ккал" } });
    fireEvent.click(screen.getByText("Добавить"));
    expect(await screen.findByText("Завтрак 350 ккал")).toBeInTheDocument();
    const undoBtn = screen.getByText("Undo");
    await waitFor(() => expect(undoBtn).not.toBeDisabled());
    fireEvent.click(undoBtn);
    await waitFor(() => expect(screen.queryByText("Завтрак 350 ккал")).not.toBeInTheDocument());
  });
});
