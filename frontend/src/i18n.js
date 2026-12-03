import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import en from "./languages/en.json";
import zh from "./languages/zh.json";
import bm from "./languages/bm.json";

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    zh: { translation: zh },
    bm: { translation: bm },
  },
  lang: "en",
  fallbackLng: "en",
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;