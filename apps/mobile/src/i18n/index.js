// صيغ الجمع العربية (مقعد، مقعدان، 3 مقاعد) تحتاج Intl.PluralRules؛ يُضاف فقط إن
// لم يوفّره محرك Hermes.
import "intl-pluralrules";
import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import ar from "./ar.json";

// العربية وحدها الآن. لغة أخرى تُضاف بملف ترجمة جديد هنا دون تغيير الشاشات.
const i18n = createInstance();
i18n.use(initReactI18next);
i18n.init({
  resources: { ar: { translation: ar } },
  lng: "ar",
  fallbackLng: "ar",
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
