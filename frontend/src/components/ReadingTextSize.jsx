import { useState } from "react";

const labels = {
  en: { smaller: "Decrease text size", larger: "Increase text size", save: "Save", saved: "Text size saved.", saveFailed: "Could not save text size." },
  zh: { smaller: "縮小字體", larger: "放大字體", save: "儲存", saved: "已儲存字體大小。", saveFailed: "無法儲存字體大小。" },
  bm: { smaller: "Kecilkan saiz teks", larger: "Besarkan saiz teks", save: "Simpan", saved: "Saiz teks disimpan.", saveFailed: "Saiz teks tidak dapat disimpan." },
};

const textSizeKey = "service-perfecting-text-size";
const defaultTextSize = 100;
const minTextSize = 87.5;
const maxTextSize = 175;
const textSizeStep = 12.5;

function readTextSize() {
  try {
    const size = Number(localStorage.getItem(textSizeKey));
    if (size >= minTextSize && size <= maxTextSize) return size;
  } catch {
    return defaultTextSize;
  }
  return defaultTextSize;
}

export default function ReadingTextSize({ lang, toolbarClassName = "", children }) {
  const copy = labels[lang] ?? labels.en;
  const [textSize, setTextSize] = useState(readTextSize);
  const [saveFeedback, setSaveFeedback] = useState("");

  function changeTextSize(step) {
    setTextSize((size) => Math.min(maxTextSize, Math.max(minTextSize, size + step)));
    setSaveFeedback("");
  }

  function saveTextSize() {
    try {
      localStorage.setItem(textSizeKey, String(textSize));
      setSaveFeedback(copy.saved);
    } catch {
      setSaveFeedback(copy.saveFailed);
    }
  }

  return (
    <>
      <div className={`flex flex-wrap items-center gap-2 ${toolbarClassName}`}>
        <button
          type="button"
          aria-label={copy.smaller}
          onClick={() => changeTextSize(-textSizeStep)}
          disabled={textSize <= minTextSize}
          className="min-h-9 min-w-9 rounded-lg border border-slate-200 bg-white px-2 font-semibold text-[#1e2b50] hover:bg-slate-100 disabled:opacity-50"
        >
          A−
        </button>
        <button
          type="button"
          aria-label={copy.larger}
          onClick={() => changeTextSize(textSizeStep)}
          disabled={textSize >= maxTextSize}
          className="min-h-9 min-w-9 rounded-lg border border-slate-200 bg-white px-2 font-semibold text-[#1e2b50] hover:bg-slate-100 disabled:opacity-50"
        >
          A+
        </button>
        <button
          type="button"
          onClick={saveTextSize}
          className="min-h-9 rounded-lg bg-[#1e2b50] px-3 font-semibold text-white hover:bg-[#2d3e6b]"
        >
          {copy.save}
        </button>
        <span role="status" className="text-sm text-slate-600">{saveFeedback}</span>
      </div>
      {children(textSize)}
    </>
  );
}
