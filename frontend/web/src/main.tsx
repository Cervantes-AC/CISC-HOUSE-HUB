import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
// Bundled so no font service is contacted.
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/source-sans-3";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
