import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ContourWorkspace } from "../../src/app/contours/ContourWorkspace";
import { contourRegistry } from "../../src/app/contour-registry";

describe("Stage 18 VaultOutboxPanel and DomainForms", () => {
  it("renders nutrition domain form and vault outbox controls", async () => {
    const nutrition = contourRegistry.find((c) => c.slug === "nutrition")!;
    render(
      <MemoryRouter>
        <ContourWorkspace contour={nutrition} />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.queryByText(/Загрузка из Dexie v4/)).not.toBeInTheDocument());
    expect(screen.getByText(/Хранилище и Outbox/)).toBeInTheDocument();
    expect(screen.getByText("Записать приём")).toBeInTheDocument();
  });
});
