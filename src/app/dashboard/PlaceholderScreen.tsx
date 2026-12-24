import { Link } from "react-router-dom";
import { LifeOSDatabase } from "../../platform/database";
import type { ContourDefinition } from "../contour-registry";
import { SliceCrudPanel } from "./SliceCrudPanel";

const sharedDb = new LifeOSDatabase("life_os_v1_stage14");

export function PlaceholderScreen({ contour }: { readonly contour: ContourDefinition }) {
  const isSlice =
    contour.slug === "time-actions" ||
    contour.slug === "habits-routines" ||
    contour.slug === "journal";

  const sliceBadge =
    contour.slug === "time-actions"
      ? "Срез A · act (TaskRecord + Outbox)"
      : contour.slug === "habits-routines"
        ? "Срез B · hab (HabitRecord)"
        : contour.slug === "journal"
          ? "Срез C · jrn (JournalEntryRecord)"
          : `Контур ${contour.id}`;

  return (
    <section className="surface-card">
      <p className="muted">{sliceBadge}</p>
      <h1>
        {contour.icon} {contour.name}
      </h1>
      <p className="muted">{contour.summary}</p>
      {isSlice ? <SliceCrudPanel db={sharedDb} slug={contour.slug} /> : null}
      <div style={{ marginTop: 16 }}>
        <Link className="button" to="/">
          На главную
        </Link>
      </div>
    </section>
  );
}
