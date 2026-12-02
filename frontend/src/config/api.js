const PROD_API_URL = "https://ai-code-reviewer-2-rkq0.onrender.com";

export function getApiUrl() {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl && envUrl !== "undefined" && envUrl !== "null") {
    return envUrl.replace(/\/+$/, "");
  }

  const isLocalhost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  return isLocalhost ? "http://localhost:5000" : PROD_API_URL;
}

export const API_URL = getApiUrl();
