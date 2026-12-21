import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { BrowserRouter } from "react-router-dom";
import "./lib/i18n";
import { EnvErrorFallback } from "./components/EnvErrorFallback";
import { Analytics } from "@vercel/analytics/react";

const basename = import.meta.env.BASE_URL;

const envError = (window as unknown as { __ENV_VALIDATION_ERROR__?: unknown }).__ENV_VALIDATION_ERROR__;

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Analytics />
    {envError ? (
      <EnvErrorFallback />
    ) : (
      <BrowserRouter basename={basename}>
        <App />
      </BrowserRouter>
    )}
  </React.StrictMode>,
);

// Install the lightweight public-shell PWA worker only in production.
// The worker never caches authenticated pages, API calls, or user data.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((error) => {
      console.warn('Mobile Morocco offline support could not be enabled:', error);
    });
  }, { once: true });
}
