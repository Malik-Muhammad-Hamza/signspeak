/* eslint-disable react-refresh/only-export-components -- entry point file, not a component module */
import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

const V2Demo = lazy(() => import("./v2/V2Demo.jsx"));

const params = new URLSearchParams(window.location.search);
if (params.has("v")) {
  params.delete("v");
  const query = params.toString();
  const normalizedUrl = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
  window.history.replaceState(window.history.state, "", normalizedUrl);
}

const rootElement = document.getElementById("root");
const root = window.__signSpeakRoot ?? createRoot(rootElement);
window.__signSpeakRoot = root;

root.render(
  <StrictMode>
    <Suspense fallback={<div style={{ color: "#111827", padding: 40 }}>Loading SignSpeak...</div>}>
      <V2Demo />
    </Suspense>
  </StrictMode>
);
