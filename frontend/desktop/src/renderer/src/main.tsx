import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
// Bundled so no font service is contacted (the CSP allows only local files).
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/source-sans-3";
import "./styles.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("The renderer root element is missing.");
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
