import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./design-system/tokens.css";
import "./design-system/global.css";
import { AppRouter } from "./app/router/AppRouter";
const root = document.getElementById("root");
if (!root) throw new Error("Root element #root not found.");
createRoot(root).render(
  <StrictMode>
    <AppRouter />
  </StrictMode>,
);
