import { lazy, Suspense } from "react";
import { HashRouter, Outlet, Route, Routes } from "react-router-dom";
import { contourRegistry } from "../contour-registry";
import { Dashboard } from "../dashboard/Dashboard";
import { PlaceholderScreen } from "../dashboard/PlaceholderScreen";
import { RouteErrorBoundary } from "./RouteErrorBoundary";
const LazyDiagnosticsRoute = lazy(() =>
  import("./LazyDiagnosticsRoute").then((m) => ({ default: m.LazyDiagnosticsRoute })),
);
function ShellLayout() {
  return (
    <main>
      <RouteErrorBoundary>
        <Suspense fallback={<div>Загрузка…</div>}>
          <Outlet />
        </Suspense>
      </RouteErrorBoundary>
    </main>
  );
}
export function AppRouter() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<ShellLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="diagnostics-lazy" element={<LazyDiagnosticsRoute />} />
          {contourRegistry.map((c) => (
            <Route key={c.id} path={c.slug} element={<PlaceholderScreen contour={c} />} />
          ))}
        </Route>
      </Routes>
    </HashRouter>
  );
}
