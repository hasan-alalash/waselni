import { API_URL } from "./session";

// الصور محفوظة على الخادم كمسار نسبي (/uploads/...).
export function mediaUrl(path) {
  if (!path) return null;
  return /^https?:\/\//.test(path) ? path : `${API_URL}${path}`;
}
