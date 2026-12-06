import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { installApi } from "./api";
import "./index.css";
import { start } from "./state/actions";
import { watchFlipper } from "./state/connection";

const root = document.getElementById("root");
if (!root) {
  throw new Error("missing #root");
}

installApi();
void start();
void watchFlipper();
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
