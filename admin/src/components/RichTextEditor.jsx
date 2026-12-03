
import { useRef, useMemo } from "react";
import JoditEditor from "jodit-react";

export default function RichTextEditor({
  value,
  onChange,
  height = 300,
  placeholder = "Enter meeting content...",
}) {
  const editor = useRef(null);

  const config = useMemo(
    () => ({
      readonly: false,
      placeholder,
      showPlaceholder: Boolean(placeholder),
      height,
      language: "en",
      toolbarAdaptive: false,
      toolbarSticky: false,
      spellcheck: false,
      statusbar: false,
      showCharsCounter: false,
      showWordsCounter: false,
      showXPathInStatusbar: false,

      buttons: [
        "source",
        "|",
        "bold",
        "italic",
        "underline",
        "strikethrough",
        "eraser",
        "|",
        "font",
        "fontsize",
        "paragraph",
        "brush",
        "|",
        "ul",
        "ol",
        "indent",
        "outdent",
        "align",
        "|",
        "table",
        "link",
        "image",
        "video",
        "|",
        "undo",
        "redo",
        "fullsize",
      ],

      uploader: {
        insertImageAsBase64URI: true,
      },
    }),
    [height, placeholder]
  );

  return (
    <JoditEditor
      ref={editor}
      value={value}
      config={config}
      onBlur={(newContent) => onChange(newContent)}
    />
  );
}
