import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Plus, Trash2 } from "lucide-react";
import RichTextEditor from "../../components/RichTextEditor";
import { eventJson, eventsRequest } from "./eventsApi";

// Generate an empty registration option
const newOption = () => ({
  id: crypto.randomUUID(),
  nameEN: "",
  nameZH: "",
  nameBM: "",
  fee: "",
});

export default function EventForm() {
  const { lang = "en", id } = useParams();
  return <EventEditor key={id ?? "new"} lang={lang} id={id} />;
}

function EventEditor({ lang, id }) {

  const { search } = useLocation();
  const base = `/${lang}/admin/events${search}`;
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const originalDescriptions = useRef({});
  const [loaded, setLoaded] = useState(!isEdit);
  const [saving, setSaving] = useState(false);
  const [requestError, setRequestError] = useState("");

  // Event information
  const [form, setForm] = useState({
    from: "",
    to: "",

    titleEN: "",
    descriptionEN: "",

    titleZH: "",
    descriptionZH: "",

    titleBM: "",
    descriptionBM: "",

    registrationOption: false,

    requireIC: false,
    requireAge: false,
    videoTraining: false,

    eligibility: "all",
    status: "Closed",
  });

  // Registration options
  const [options, setOptions] = useState(() => [
    newOption(),
  ]);

  const [optionError, setOptionError] = useState("");

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    eventsRequest(`/${id}`, { signal: controller.signal }).then(({ event, options }) => {
      if (controller.signal.aborted) return;
      originalDescriptions.current = event;
      setForm(event);
      setOptions(options.length ? options.map((option) => ({
        ...option, nameEN: option.nameEN ?? "", nameZH: option.nameZH ?? "",
        nameBM: option.nameBM ?? "", fee: option.fee === null ? "" : String(option.fee),
      })) : [newOption()]);
      setLoaded(true);
    }).catch((error) => {
      if (!controller.signal.aborted) setRequestError(error.message);
    });
    return () => controller.abort();
  }, [id]);

  // Update event information
  function updateField(name, value) {
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (name === "registrationOption") {
      setOptionError("");
    }
  }

  // Update registration option
  function updateOption(optionId, field, value) {
    setOptions((prev) =>
      prev.map((option) =>
        option.id === optionId
          ? { ...option, [field]: value }
          : option
      )
    );

    setOptionError("");
  }

  // Validate registration option
  function isOptionComplete(option) {
    return (
      [option.nameEN, option.nameZH, option.nameBM].some((name) => name.trim()) &&
      option.fee.trim() !== "" &&
      Number.isFinite(Number(option.fee)) &&
      Number(option.fee) >= 0
    );
  }

  // Add another registration option
  function addOption() {
    const incomplete = options.some(
      (option) => !isOptionComplete(option)
    );

    if (incomplete) {
      setOptionError(
        "Please complete the current registration option first."
      );
      return;
    }

    setOptions((prev) => [
      ...prev,
      newOption(),
    ]);

    setOptionError("");
  }

  // Remove registration option
  function removeOption(optionId) {
    setOptions((prev) => {
      if (prev.length === 1) {
        return prev;
      }

      return prev.filter(
        (option) => option.id !== optionId
      );
    });

    setOptionError("");
  }

  // Submit event
  async function handleSubmit(e) {
    e.preventDefault();

    // Validate event date
    if (form.to < form.from) {
      alert(
        "End date cannot be earlier than start date."
      );
      return;
    }

    // Validate registration options
    if (form.registrationOption) {
      if (
        options.length === 0 ||
        options.some(
          (option) => !isOptionComplete(option)
        )
      ) {
        setOptionError(
          "Please complete all registration option details."
        );
        return;
      }
    }

    // Prepare data for backend
    const payload = {
      ...form,

      registrationOptions: form.registrationOption
        ? options.map((option) => ({
            ...(typeof option.id === "number" ? { id: option.id } : {}),
            nameEN: option.nameEN.trim(),
            nameZH: option.nameZH.trim(),
            nameBM: option.nameBM.trim(),
            fee: Number(option.fee),
          }))
        : [],
    };

    for (const key of ["descriptionEN", "descriptionZH", "descriptionBM"]) {
      if (payload[key] === originalDescriptions.current[key]) delete payload[key];
    }
    setRequestError("");
    setSaving(true);
    try {
      await eventsRequest(id ? `/${id}` : "", eventJson(id ? "PUT" : "POST", payload));
      navigate(base);
    } catch (error) {
      setRequestError(error.message);
    } finally {
      setSaving(false);
    }
  }

  if (!loaded) {
    return (
      <section className="bg-white p-4">
        <p role={requestError ? "alert" : "status"}>{requestError || "Loading event…"}</p>
        <Link to={base} className="mt-3 inline-block text-sky-700">Back to List</Link>
      </section>
    );
  }

  // Common styles
  const inputClass =
    "h-[35px] w-full min-w-0 border border-[#cbd0da] bg-white px-3 text-sm text-gray-700 outline-none focus:border-[#3989bc]";

  const labelClass =
    "mb-1.5 block text-sm font-bold text-gray-700";

  const sectionTitle =
    "mb-2 text-sm font-bold text-[#304fa0]";

  // Language sections
  const languages = [
    {
      label: "English",
      title: "titleEN",
      description: "descriptionEN",
    },
    {
      label: "Chinese",
      title: "titleZH",
      description: "descriptionZH",
    },
    {
      label: "BM",
      title: "titleBM",
      description: "descriptionBM",
    },
  ];

  return (
    <section className="w-full bg-white p-4">

      {/* ================================= */}
      {/* PAGE TITLE                        */}
      {/* ================================= */}

      <div className="mb-5 border-b-[3px] border-[#d1d5db] pb-3">
        <h1 className="text-[23px] font-medium text-[#333333]">
          Event Registration -{" "}
          {isEdit ? "Edit" : "Create"}
        </h1>
      </div>

      <form onSubmit={handleSubmit}>

        {/* ================================= */}
        {/* EVENT DATE                        */}
        {/* ================================= */}

        <div className="mb-5 space-y-2">

          {/* From Date */}
          <div>
            <label
              htmlFor="from"
              className={labelClass}
            >
              From
              <span className="text-red-600">*</span>
            </label>

            <input
              id="from"
              type="date"
              required
              value={form.from}
              onChange={(e) =>
                updateField("from", e.target.value)
              }
              className={inputClass}
            />
          </div>

          {/* To Date */}
          <div>
            <label
              htmlFor="to"
              className={labelClass}
            >
              To
              <span className="text-red-600">*</span>
            </label>

            <input
              id="to"
              type="date"
              required
              min={form.from || undefined}
              value={form.to}
              onChange={(e) =>
                updateField("to", e.target.value)
              }
              className={inputClass}
            />
          </div>

        </div>

        {/* ================================= */}
        {/* MULTILINGUAL EVENT INFORMATION    */}
        {/* ================================= */}

        {languages.map((language) => (
          <div
            key={language.label}
            className="mb-5"
          >

            {/* Language heading */}
            <h2 className={sectionTitle}>
              {language.label}
            </h2>

            <div className="space-y-4 border border-[#8c9de5] p-4">

              {/* Event Title */}
              <div>
                <label
                  htmlFor={language.title}
                  className={labelClass}
                >
                  Title
                </label>

                <input
                  id={language.title}
                  type="text"
                  maxLength={191}
                  value={form[language.title]}
                  onChange={(e) =>
                    updateField(
                      language.title,
                      e.target.value
                    )
                  }
                  className={inputClass}
                />
              </div>

              {/* Event Description */}
              <div>
                <div className={labelClass}>
                  Description
                </div>

                <RichTextEditor
                  value={form[language.description]}
                  onChange={(content) =>
                    updateField(
                      language.description,
                      content
                    )
                  }
                  placeholder="Enter event description..."
                />
              </div>

            </div>
          </div>
        ))}

        {/* ================================= */}
        {/* REGISTRATION OPTION               */}
        {/* ================================= */}

        <div className="mb-6">

          <label className="mb-3 flex cursor-pointer items-center gap-3 text-sm font-bold text-[#304fa0]">

            <input
              type="checkbox"
              checked={form.registrationOption}
              onChange={(e) =>
                updateField(
                  "registrationOption",
                  e.target.checked
                )
              }
              className="accent-blue-600"
            />

            Registration Option

          </label>

          {/* Display only when enabled */}
          {form.registrationOption && (
            <>

              {/* Example */}
              <p className="mb-2 text-sm text-gray-700">
                Example: Name (EN) = Single Room |
                Name (ZH) = 单人套房 |
                Name (BM) = Bilik Seorang |
                Fee (RM) = 980
              </p>

              <div className="space-y-3 border border-[#8c9de5] p-2">

                {/* Registration option rows */}
                {options.map((option, index) => (
                  <div
                    key={option.id}
                    className="grid grid-cols-1 items-center gap-3 lg:grid-cols-[1fr_1fr_1fr_0.65fr_35px]"
                  >

                    {/* English Name */}
                    <input
                      type="text"
                      maxLength={191}
                      aria-label={`Option ${index + 1} English name`}
                      placeholder="Name (EN)"
                      value={option.nameEN}
                      onChange={(e) =>
                        updateOption(
                          option.id,
                          "nameEN",
                          e.target.value
                        )
                      }
                      className={inputClass}
                    />

                    {/* Chinese Name */}
                    <input
                      type="text"
                      maxLength={191}
                      aria-label={`Option ${index + 1} Chinese name`}
                      placeholder="Name (ZH)"
                      value={option.nameZH}
                      onChange={(e) =>
                        updateOption(
                          option.id,
                          "nameZH",
                          e.target.value
                        )
                      }
                      className={inputClass}
                    />

                    {/* Malay Name */}
                    <input
                      type="text"
                      maxLength={191}
                      aria-label={`Option ${index + 1} Malay name`}
                      placeholder="Name (BM)"
                      value={option.nameBM}
                      onChange={(e) =>
                        updateOption(
                          option.id,
                          "nameBM",
                          e.target.value
                        )
                      }
                      className={inputClass}
                    />

                    {/* Registration Fee */}
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      aria-label={`Option ${index + 1} fee`}
                      placeholder="Fee (RM)"
                      value={option.fee}
                      onChange={(e) =>
                        updateOption(
                          option.id,
                          "fee",
                          e.target.value
                        )
                      }
                      className={inputClass}
                    />

                    {/* Remove Option */}
                    {options.length > 1 && (
                      <button
                        type="button"
                        title="Remove Option"
                        aria-label="Remove registration option"
                        onClick={() =>
                          removeOption(option.id)
                        }
                        className="flex h-8.75 items-center justify-center text-red-600 hover:text-red-800"
                      >
                        <Trash2 size={17} />
                      </button>
                    )}

                  </div>
                ))}

                {/* Validation Message */}
                {optionError && (
                  <p
                    role="alert"
                    className="text-sm text-red-600"
                  >
                    {optionError}
                  </p>
                )}

                {/* Add Another Option */}
                <div className="flex justify-end px-2 py-2">

                  <button
                    type="button"
                    title="Add Registration Option"
                    aria-label="Add registration option"
                    onClick={addOption}
                    className="flex h-8.75 w-8.75 items-center justify-center rounded-[3px] border border-[#008d4c] bg-[#00a65a] text-white hover:bg-[#008d4c]"
                  >
                    <Plus
                      size={19}
                      strokeWidth={3}
                    />
                  </button>

                </div>

              </div>
            </>
          )}

        </div>

        {/* ================================= */}
        {/* OTHER FIELDS                      */}
        {/* ================================= */}

        <div className="mb-6">

          <h2 className={sectionTitle}>
            Other Fields:
          </h2>

          <div className="space-y-3 pl-5">

            {/* IC Number / Passport */}
            <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">

              <input
                type="checkbox"
                checked={form.requireIC}
                onChange={(e) =>
                  updateField(
                    "requireIC",
                    e.target.checked
                  )
                }
                className="accent-blue-600"
              />

              IC Number/Passport

            </label>

            {/* Age */}
            <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">

              <input
                type="checkbox"
                checked={form.requireAge}
                onChange={(e) =>
                  updateField(
                    "requireAge",
                    e.target.checked
                  )
                }
                className="accent-blue-600"
              />

              Age

            </label>

            {/* Video Training */}
            <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">

              <input
                type="checkbox"
                checked={form.videoTraining}
                onChange={(e) =>
                  updateField(
                    "videoTraining",
                    e.target.checked
                  )
                }
                className="accent-blue-600"
              />

              Video Training

            </label>
          </div>

        </div>

        {/* ================================= */}
        {/* WHO CAN REGISTER                  */}
        {/* ================================= */}

        <div className="mb-6">

          <h2 className={sectionTitle}>
            Who can Register:
          </h2>

          <div className="flex flex-wrap gap-4 pl-5">

            {[
              {
                value: "all",
                label: "All",
              },
              {
                value: "brothers",
                label: "Brothers Only",
              },
              {
                value: "sisters",
                label: "Sisters Only",
              },
            ].map((item) => (
              <label
                key={item.value}
                className="flex cursor-pointer items-center gap-2 text-sm font-semibold"
              >

                <input
                  type="radio"
                  name="eligibility"
                  value={item.value}
                  checked={
                    form.eligibility === item.value
                  }
                  onChange={(e) =>
                    updateField(
                      "eligibility",
                      e.target.value
                    )
                  }
                  className="accent-blue-600"
                />

                {item.label}

              </label>
            ))}

          </div>

        </div>

        {/* ================================= */}
        {/* REGISTRATION STATUS               */}
        {/* ================================= */}

        <div className="mb-6">
          <h2 className={sectionTitle}>Registration Status:</h2>
          <select
            aria-label="Registration Status"
            value={form.status}
            onChange={(e) => updateField("status", e.target.value)}
            className={`${inputClass} max-w-xs`}
          >
            <option value="Open">Open</option>
            <option value="Closed">Closed</option>
            {isEdit && <option value="Event ended">Event ended</option>}
          </select>
        </div>

        {/* ================================= */}
        {/* SUBMIT AND CANCEL                 */}
        {/* ================================= */}

        {requestError && <p role="alert" className="mb-3 text-sm text-red-700">{requestError}</p>}

        <div className="mt-8 flex justify-end gap-3 border-t border-gray-300 pt-4">

          <button
            type="submit"
            disabled={saving}
            className="rounded-[3px] border border-[#307ba5] bg-[#3989bc] px-4 py-2 text-sm font-medium text-white hover:bg-[#307ba5]"
          >
            {saving ? "Saving…" : isEdit ? "Update" : "Submit"}
          </button>

          <Link
            to={base}
            className="rounded-[3px] border border-gray-300 bg-[#f2f2f2] px-4 py-2 text-sm text-gray-700 hover:bg-gray-200"
          >
            Cancel
          </Link>

        </div>

      </form>

    </section>
  );
}
