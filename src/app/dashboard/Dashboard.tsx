import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { contourRegistry } from "../contour-registry";
import type { SliceEntityRecord } from "../storage/dexie-bridge";
import { getContourCounts, searchAllEntities } from "../storage/global-search";
import { QuickCaptureBar } from "./QuickCaptureBar";
import { ReleaseAuditPanel } from "./ReleaseAuditPanel";
import { SystemStatusBar } from "./SystemStatusBar";

const ALL_GROUPS = "Все";

export function Dashboard() {
  const [activeGroup, setActiveGroup] = useState<string>(ALL_GROUPS);
  const [query, setQuery] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [searchResults, setSearchResults] = useState<SliceEntityRecord[]>([]);
  const [refreshTick, setRefreshTick] = useState(0);

  const handleDataChanged = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  const groups = useMemo(() => {
    const unique = new Set<string>();
    for (const c of contourRegistry) {
      unique.add(c.group);
    }
    return [ALL_GROUPS, ...Array.from(unique)];
  }, []);

  useEffect(() => {
    let active = true;
    getContourCounts()
      .then((map) => {
        if (active) setCounts(map);
      })
      .catch(() => {
        if (active) setCounts({});
      });
    return () => {
      active = false;
    };
  }, [refreshTick]);

  useEffect(() => {
    let active = true;
    const q = query.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    searchAllEntities(q, 12)
      .then((rows) => {
        if (active) setSearchResults(rows);
      })
      .catch(() => {
        if (active) setSearchResults([]);
      });
    return () => {
      active = false;
    };
  }, [query, refreshTick]);

  const visibleContours = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contourRegistry.filter((c) => {
      if (activeGroup !== ALL_GROUPS && c.group !== activeGroup) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) || c.group.toLowerCase().includes(q) || c.id.includes(q)
      );
    });
  }, [activeGroup, query]);

  return (
    <div>
      <SystemStatusBar refreshSignal={refreshTick} onChanged={handleDataChanged} />
      <QuickCaptureBar onCaptured={handleDataChanged} />
      <ReleaseAuditPanel />
      <div className="workspace-toolbar" aria-label="Поиск и фильтр контуров">
        <input
          className="input"
          style={{ flex: "1 1 240px" }}
          placeholder="Поиск контуров и записей…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className="select"
          aria-label="Группа контуров"
          value={activeGroup}
          onChange={(e) => setActiveGroup(e.target.value)}
        >
          {groups.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </div>

      {searchResults.length > 0 && (
        <section className="domain-panel" aria-label="Найденные записи">
          <strong>Найденные записи ({searchResults.length})</strong>
          <div className="entry-list" style={{ marginTop: 8 }}>
            {searchResults.map((item) => (
              <Link
                key={item.id}
                to={`/${item.contour_slug}`}
                className="entry-row"
                style={{ textDecoration: "none", color: "inherit" }}
              >
                <div>
                  <strong>{item.title}</strong>
                  {item.notes && <div className="muted">{item.notes}</div>}
                </div>
                <span className="badge">{item.contour_slug}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <nav aria-label="Контуры" className="contour-list">
        {visibleContours.map((c) => {
          const count = counts[c.slug] ?? 0;
          return (
            <Link className="contour-item" key={c.id} to={`/${c.slug}`}>
              <span aria-hidden="true">{c.icon}</span>
              <span className="contour-num">{c.id}</span>
              <span style={{ flex: 1 }}>{c.name}</span>
              {count > 0 && <span className="badge">{count}</span>}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
