const backendOrigin =
  process.env.REACT_APP_BACKEND_ORIGIN ||
  `${window.location.protocol}//${window.location.hostname}:8100`;

export const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || `${backendOrigin}/api`;

export function getBackendAssetUrl(path) {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${backendOrigin}/${path}`;
}
