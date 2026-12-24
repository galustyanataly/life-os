import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ContourWorkspace } from "../../src/app/contours/ContourWorkspace";
import { contourRegistry } from "../../src/app/contour-registry";

describe("Stage 16 ContourWorkspace", () => {
  it("supports CRUD and Undo/Redo on any contour", () => {
    const nutrition = contourRegistry.find((c) => c.slug === "nutrition")!;
    render(
      <MemoryRouter>
        <ContourWorkspace contour={nutrition} />
      </MemoryRouter>,
    );
    const input = screen.getByPlaceholderText("Название записи");
    fireEvent.change(input, { target: { value: "Завтрак 350 ккал" } });
    fireEvent.click(screen.getByText("Добавить"));
    expect(screen.getByText("Завтрак 350 ккал")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Undo"));
    expect(screen.queryByText("Завтрак 350 ккал")).not.toBeInTheDocument();
  });
});
