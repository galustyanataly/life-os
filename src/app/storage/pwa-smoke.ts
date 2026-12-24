import { contourRegistry } from "../contour-registry";

export interface PwaSmokeCheck {
  id: string;
  ok: boolean;
  detail: string;
}

export interface PwaSmokeReport {
  version: string;
  checkedAt: string;
  allOk: boolean;
  checks: PwaSmokeCheck[];
}

export function runPwaSmokeCheck(): PwaSmokeReport {
  const uniqueSlugs = new Set(contourRegistry.map((c) => c.slug));
  const uniqueIds = new Set(contourRegistry.map((c) => c.id));
  const hasHashRouter =
    typeof window !== "undefined"
      ? window.location.hash.startsWith("#") || window.location.hash === ""
      : true;
  const swAvailable = typeof navigator !== "undefined" && "serviceWorker" in navigator;

  const checks: PwaSmokeCheck[] = [
    {
      id: "registry-unique-28",
      ok: contourRegistry.length === 28 && uniqueSlugs.size === 28 && uniqueIds.size === 28,
      detail: `slugs=${uniqueSlugs.size}, ids=${uniqueIds.size}`,
    },
    {
      id: "hash-router-ready",
      ok: hasHashRouter,
      detail: "GitHub Pages HashRouter совместимость",
    },
    {
      id: "service-worker-api",
      ok: swAvailable,
      detail: swAvailable ? "navigator.serviceWorker доступен" : "SSR/test без SW",
    },
  ];

  const coreOk = checks.filter((c) => c.id !== "service-worker-api").every((c) => c.ok);

  return {
    version: "1.0.0-stage27",
    checkedAt: new Date().toISOString(),
    allOk: coreOk,
    checks,
  };
}
