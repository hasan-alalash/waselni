import * as WebBrowser from "expo-web-browser";
import { API_URL } from "./session";

// صفحات الموقع (الشروط، الخصوصية، المساعدة) تُفتح داخل التطبيق بمتصفح النظام.
export function openWebPage(path) {
  return WebBrowser.openBrowserAsync(`${API_URL}${path}`).catch(() => {});
}
