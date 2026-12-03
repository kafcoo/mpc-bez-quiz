import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronLeft,
  Clock,
  Download,
  Flag,
  Layers3,
  ListChecks,
  Moon,
  Play,
  RotateCcw,
  ShieldCheck,
  Sun,
  Target,
  Upload,
  X,
  Zap,
} from "lucide-react";
import {
  answer,
  createControlSession,
  createFinalSession,
  createSession,
  emptyProgress,
  finish,
  fresh,
  isDueForReview,
  isProblem,
  load,
  mastered,
  parseStore,
  questions,
  questionSets,
  mainQuestionSets,
  mainZtQuestions,
  extraQuestionSet,
  ktQuestions,
  CONTROL_COUNT,
  CONTROL_TITLE,
  FINAL_COUNT,
  FINAL_EXTRA_COUNT,
  FINAL_MINUTES,
  FINAL_TARGET,
  FINAL_TITLE,
  REVIEW_CORRECT_MINUTES,
  REVIEW_INCORRECT_MINUTES,
  currentKeyRevision,
  isCurrentKtKey,
  isKt,
  questionNumber,
  save,
  stats,
  type Answer,
  type Question,
  type Result,
  type Store,
} from "./engine";
const groups = [
  [1, 12],
  [13, 24],
  [25, 36],
  [37, 48],
  [49, 62],
];
const practiceTitles = {
  full: "Kompletní test",
  fullZt: "Trénink všech sad",
  fullSet: "Procvičit celou vybranou sadu",
  group: "Výběr skupiny",
  problems: "Zopakovat otázky",
};
type Mode = keyof typeof practiceTitles | "control" | "final" | "block";
type ConfigMode = Exclude<Mode, "block">;
type HomePanel = "groups" | "simulation" | "training";
const blockSize = 10;
function formatQuestionRanges(items: Question[]) {
  const ranges: [number, number][] = [];
  for (const { originalNumber: number } of items) {
    const last = ranges.at(-1);
    if (last && last[1] + 1 === number) last[1] = number;
    else ranges.push([number, number]);
  }
  return ranges
    .map(([from, to]) => (from === to ? String(from) : `${from}–${to}`))
    .join(", ");
}
const fmt = (v: number | null) => (v === null ? "—" : `${v} %`);
const statusText = {
  verified: "Lokálně ověřeno",
  provisional: "Pracovní návrh",
  provisional_ambiguous: "Předběžné · nejednoznačné",
  needs_review: "K ověření",
};
function download(name: string, data: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function initial() {
  try {
    return { store: load(), error: "" };
  } catch {
    return {
      store: fresh(),
      error:
        "Uložená data se nepodařilo načíst. Původní záznam zůstává v úložišti; stáhněte ho v Nastavení před nahrazením.",
    };
  }
}
export default function App() {
  const [boot] = useState(initial);
  const [store, setStore] = useState<Store>(boot.store);
  const [error, setError] = useState(boot.error);
  const [blocked, setBlocked] = useState(!!boot.error);
  const [page, setPage] = useState("home");
  const section = store.settings.section ?? "kt";
  const isZtSection = section === "zt";
  const [practiceSetId, setPracticeSetId] = useState("all");
  const [homePanel, setHomePanel] = useState<HomePanel | null>(null);
  const [config, setConfig] = useState<ConfigMode | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [range, setRange] = useState("all");
  const [filter, setFilter] = useState("all");
  const [showKey, setShowKey] = useState(false);
  const [editing, setEditing] = useState<Question | null>(null);
  const [clock, setClock] = useState(Date.now());
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(12);
  const [immediate, setImmediate] = useState(true);
  const [notice, setNotice] = useState("");
  const upload = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const hasKtOverrides = Object.values(store.overrides).some(isKt);
  const all = questions.map((q) =>
    isKt(q) ? q : (store.overrides[q.id] ?? q),
  );
  const includeExtraQuestions = store.settings.includeExtraQuestions ?? false;
  const ztQuestions = includeExtraQuestions ? questions : mainZtQuestions;
  const ztQuestionIds = new Set(ztQuestions.map((q) => q.id));
  const trainingSets = includeExtraQuestions ? questionSets : mainQuestionSets;
  const scoped = isZtSection
    ? all.filter((q) => ztQuestionIds.has(q.id))
    : all.filter(isKt);
  const hasReviewQuestions = all.some(
    (question) =>
      question.answerStatus === "needs_review" ||
      question.correctAnswerId === null,
  );
  const categories = [...new Set(scoped.map((q) => q.category))];
  const summary = stats(store.answers);
  const reviewQuestions = scoped.filter((q) =>
    isDueForReview(store.progress[q.id], clock),
  );
  const allSets: typeof questionSets = [
    {
      id: "all",
      label: "Všechny dostupné sady",
      legacyLabels: ["Všechny sady dohromady"],
      questions: ztQuestions,
    },
    ...trainingSets,
  ];
  const practiceSet =
    allSets.find((set) => set.id === practiceSetId) ?? allSets[0];
  const practiceQuestionIds = new Set(practiceSet.questions.map((q) => q.id));
  const groupQuestions = isZtSection
    ? scoped.filter((q) => practiceQuestionIds.has(q.id))
    : ktQuestions;
  const groupSelection = groupQuestions.filter((q) =>
    category
      ? q.category === category
      : q.originalNumber >= from && q.originalNumber <= to,
  );
  const groupMin = groupQuestions[0].originalNumber;
  const groupMax = groupQuestions[groupQuestions.length - 1].originalNumber;
  const groupCategories = [...new Set(groupQuestions.map((q) => q.category))];
  const blockCount = Math.ceil(practiceSet.questions.length / blockSize);
  const blockQuestions = (index: number) =>
    practiceSet.questions.slice(index * blockSize, (index + 1) * blockSize);
  const blockRange = (index: number) =>
    formatQuestionRanges(blockQuestions(index));
  const blockTitle = (index: number, label = practiceSet.label) =>
    `ZT · ${label} · ${blockRange(index)}`;
  const masteredCount = all.filter((q) =>
    mastered(store.progress[q.id]),
  ).length;
  const active = store.active;
  const isExam = !!active?.mode;
  const q = active?.questions[active.index];
  const secondsLeft = active?.deadline
    ? Math.max(0, Math.ceil((Date.parse(active.deadline) - clock) / 1000))
    : 0;
  const selected = active?.answers.find((a) => a.questionId === q?.id);
  const activeStats = stats(active?.answers ?? []);
  useEffect(() => {
    document.documentElement.dataset.theme = store.settings.dark
      ? "dark"
      : "light";
    if (blocked) return;
    try {
      save(store);
      setError("");
    } catch {
      setError(
        "Postup nelze uložit. Úložiště je plné nebo nedostupné. Exportujte si zálohu.",
      );
    }
  }, [store, blocked]);
  useEffect(() => {
    const t = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (store.active?.deadline && Date.parse(store.active.deadline) <= clock) {
      const completed = finish(store);
      setResult(completed.history[0]);
      setStore(completed);
      setConfig(null);
      setEditing(null);
      setPage("result");
    }
  }, [clock, store]);
  useEffect(() => {
    heading.current?.focus();
    window.scrollTo(0, 0);
  }, [page, active?.index]);
  useEffect(() => {
    if (!config && !editing) return;
    const previous = document.activeElement as HTMLElement | null;
    const modal = document.querySelector<HTMLElement>('[role="dialog"]');
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const controls = () =>
      Array.from(
        modal?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), select, textarea, [tabindex="0"]',
        ) ?? [],
      );
    controls()[0]?.focus();
    function key(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setConfig(null);
        setEditing(null);
      }
      if (event.key === "Tab") {
        const items = controls();
        const first = items[0],
          last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    }
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = oldOverflow;
      window.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, [config, !!editing]);
  function choose(id: string) {
    setStore((s) => answer(s, id));
  }
  function complete() {
    if (!active) return;
    const remaining = active.questions.length - active.answers.length;
    if (
      isExam &&
      remaining > 0 &&
      !window.confirm(
        `Zbývá ${remaining} nezodpovězených otázek. Odevzdat test?`,
      )
    )
      return;
    const completed = finish(store);
    setResult(completed.history[0]);
    setStore(completed);
    setPage("result");
  }
  function goToQuestion(index: number) {
    setStore((s) =>
      s.active?.questions[index] ? { ...s, active: { ...s.active, index } } : s,
    );
  }
  function next() {
    if (!active || (!selected && !isExam)) return;
    if (active.index === active.questions.length - 1) complete();
    else goToQuestion(active.index + 1);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        page !== "quiz" ||
        !q ||
        /INPUT|SELECT|TEXTAREA|BUTTON/.test(
          (e.target as HTMLElement).tagName,
        ) ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      )
        return;
      if (["1", "2", "3"].includes(e.key)) {
        e.preventDefault();
        choose(q.options[Number(e.key) - 1].id);
      }
      if (e.key === "Enter") {
        e.preventDefault();
        next();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function flag(id: string) {
    setStore((s) => ({
      ...s,
      progress: {
        ...s.progress,
        [id]: {
          ...(s.progress[id] ?? emptyProgress(id)),
          manuallyFlagged: !s.progress[id]?.manuallyFlagged,
        },
      },
    }));
  }
  function setDark(dark: boolean) {
    setStore((s) => ({ ...s, settings: { ...s.settings, dark } }));
  }
  function switchSection(next: "kt" | "zt") {
    setStore((s) => ({ ...s, settings: { ...s.settings, section: next } }));
    setRange("all");
    setCategory("");
    if (next !== section) setHomePanel(null);
    if (page !== "study") setPage("home");
  }
  function setExtraQuestions(enabled: boolean) {
    setStore((s) => ({
      ...s,
      settings: { ...s.settings, includeExtraQuestions: enabled },
    }));
    if (!enabled) {
      if (practiceSetId === extraQuestionSet.id) setPracticeSetId("all");
      if (range === extraQuestionSet.id) setRange("all");
      setCategory("");
    }
  }
  function toggleHomePanel(panel: HomePanel) {
    setHomePanel((current) => (current === panel ? null : panel));
    setImmediate(true);
    setNotice("");
  }
  function openConfig(mode: ConfigMode) {
    if (mode === "group") {
      setFrom(groupMin);
      setTo(
        isZtSection
          ? Math.min(groupMin + blockSize - 1, groupMax)
          : groups[0][1],
      );
    }
    setConfig(mode);
    setNotice("");
    setCategory("");
    setImmediate(true);
  }
  function start(
    mode: Mode,
    {
      blockIndex = 0,
      preset,
    }: { blockIndex?: number; preset?: [number, number] } = {},
  ) {
    let pool = scoped;
    if (mode === "block") {
      const ids = new Set(blockQuestions(blockIndex).map((q) => q.id));
      pool = all.filter((q) => ids.has(q.id));
    }
    if (mode === "full") pool = ktQuestions;
    if (mode === "fullZt") pool = scoped;
    if (mode === "fullSet") pool = groupQuestions;
    if (preset) {
      const [first, last] = preset;
      pool = ktQuestions.filter(
        (q) => q.originalNumber >= first && q.originalNumber <= last,
      );
    } else if (mode === "group") pool = groupSelection;
    if (mode === "problems")
      pool = [...reviewQuestions].sort(
        (a, b) =>
          (store.progress[b.id]?.incorrect ?? 0) -
          (store.progress[a.id]?.incorrect ?? 0),
      );
    if (
      mode !== "block" &&
      mode !== "fullZt" &&
      mode !== "fullSet" &&
      store.settings.excludeNeedsReview
    )
      pool = pool.filter(
        (q) => q.answerStatus !== "needs_review" && q.correctAnswerId,
      );
    if (!pool.length) {
      setNotice(
        "Výběr neobsahuje žádné otázky. Upravte filtry nebo přidejte obtížné otázky.",
      );
      return;
    }
    if (
      active &&
      !window.confirm(
        isExam
          ? "Nahradit rozpracovanou simulaci? Její neodevzdané odpovědi se ztratí."
          : "Nahradit rozpracovaný test? Dosavadní odpovědi ve statistikách zůstanou.",
      )
    )
      return;
    setStore((s) => ({
      ...s,
      active:
        mode === "control"
          ? createControlSession()
          : mode === "final"
            ? createFinalSession(includeExtraQuestions)
            : createSession(
                pool,
                mode === "block"
                  ? blockTitle(blockIndex)
                  : mode === "fullSet"
                    ? practiceSet.label
                    : practiceTitles[mode],
                s.settings.shuffle,
                mode === "block" || preset ? true : immediate,
              ),
    }));
    setClock(Date.now());
    setConfig(null);
    setPage("quiz");
  }
  const nav = [
    { id: "study", label: "Přehled otázek" },
    { id: "stats", label: "Moje výsledky" },
    { id: "settings", label: "Nastavení" },
  ];
  const visible = scoped.filter(
    (q) =>
      (!query ||
        [q.question, ...q.options.map((o) => o.text)]
          .join(" ")
          .toLocaleLowerCase("cs")
          .includes(query.toLocaleLowerCase("cs"))) &&
      (!category || q.category === category) &&
      (range === "all" ||
        trainingSets.some(
          (set) =>
            set.id === range && set.questions.some((item) => item.id === q.id),
        ) ||
        (groups[Number(range)] &&
          q.originalNumber >= groups[Number(range)][0] &&
          q.originalNumber <= groups[Number(range)][1])) &&
      (filter === "all" ||
        (filter === "problems" && isProblem(store.progress[q.id])) ||
        (filter === "mastered" && mastered(store.progress[q.id])) ||
        (filter === "unseen" &&
          !store.answers.some((a) => a.questionId === q.id)) ||
        (filter === "review" && q.answerStatus !== "verified")),
  );
  const renderStatus = (question: Question) => (
    <span className={`badge ${question.answerStatus}`}>
      {question.keySource === "moodle"
        ? "Klíč Moodle"
        : question.answerStatus === "verified" && question.reviewedAt
          ? "Doloženo zdrojem"
          : statusText[question.answerStatus]}
    </span>
  );
  const questionDetails = (question: Question) => (
    <div className="explanation">
      <strong>
        {question.answerStatus !== "needs_review" && question.correctAnswerId
          ? `${isCurrentKtKey(question) ? "Správná odpověď podle klíče KT" : question.keySource === "moodle" ? "Správná odpověď podle Moodle" : question.answerStatus === "verified" ? "Posouzená odpověď" : "Předběžný pracovní klíč"}: ${question.options.find((o) => o.id === question.correctAnswerId)?.text}`
          : question.correctAnswerId
            ? "Klíč je sporný · bez hodnocení"
            : "Klíč není určen · bez hodnocení"}
      </strong>
      {question.answerStatus === "needs_review" && question.correctAnswerId && (
        <p className="audit-proposal">
          Návrh ke kontrole (nehodnotí se):{" "}
          {
            question.options.find((o) => o.id === question.correctAnswerId)
              ?.text
          }
        </p>
      )}
      {question.answerStatus === "needs_review" &&
        question.sourceSupportedAnswerId && (
          <p className="audit-source-answer">
            Citované zdroje podporují:{" "}
            {
              question.options.find(
                (o) => o.id === question.sourceSupportedAnswerId,
              )?.text
            }
          </p>
        )}
      <p>{question.explanation}</p>
      <small>{question.note}</small>
      {!!question.sources?.length && (
        <div className="question-sources">
          <strong>
            Zdroje
            {question.reviewedAt &&
              ` · ${new Date(question.reviewedAt).toLocaleDateString("cs-CZ")}`}
          </strong>
          <ul>
            {question.sources.map((source) => (
              <li key={source.url}>
                <a href={source.url} target="_blank" rel="noopener noreferrer">
                  {source.title} ↗
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
  const historyRate = (entry: Result) =>
    entry.mode
      ? Math.round(
          (100 * stats(entry.answers).correct) / entry.questions.length,
        )
      : stats(entry.answers).rate;
  function renderExtraSwitch() {
    return (
      <div className="extra-questions">
        <SwitchControl
          label="Zahrnout otázky navíc"
          description={`${extraQuestionSet.questions.length} autorských a doplňkových otázek. V simulaci pak bude ${FINAL_COUNT - FINAL_EXTRA_COUNT} otázek z KT a testů VUT a ${FINAL_EXTRA_COUNT} otázek navíc.`}
          checked={includeExtraQuestions}
          onChange={setExtraQuestions}
        />
      </div>
    );
  }
  function renderTestConfig(mode: ConfigMode, titleId = "config-title") {
    const examConfig = mode === "final" || mode === "control";
    return (
      <>
        <h2 id={titleId}>
          {mode === "control"
            ? CONTROL_TITLE
            : mode === "final"
              ? FINAL_TITLE
              : practiceTitles[mode]}
        </h2>
        {mode === "control" && (
          <p>
            Vylosuje se {CONTROL_COUNT} různých otázek z {ktQuestions.length}.
            Odpovědi můžeš měnit až do odevzdání. Výsledek se zobrazí na konci.
            Simulace je bez časového limitu.
          </p>
        )}
        {mode === "final" && (
          <p>
            {FINAL_COUNT} otázek, {FINAL_MINUTES} minut a jedna správná odpověď
            na otázku. Odpovědi můžeš měnit až do odevzdání. Čas běží i po
            zavření stránky. Výsledek se zobrazí po odevzdání nebo vypršení
            času.
          </p>
        )}
        {mode === "final" && (
          <p>
            {includeExtraQuestions
              ? `Losuje se ${FINAL_COUNT - FINAL_EXTRA_COUNT} otázek ze ${mainZtQuestions.length} otázek KT a testů VUT a ${FINAL_EXTRA_COUNT} ze ${extraQuestionSet.questions.length} otázek navíc.`
              : `Losuje se ze ${mainZtQuestions.length} otázek KT a testů VUT. Každá má stejnou šanci.`}{" "}
            Každá otázka se v pokusu objeví nejvýš jednou.
          </p>
        )}
        {mode === "group" && (
          <>
            {isZtSection && (
              <p>
                {practiceSet.label} · otázky{" "}
                {formatQuestionRanges(groupQuestions)}
              </p>
            )}
            <div className="range-input">
              <label>
                Od otázky
                <input
                  type="number"
                  min={groupMin}
                  max={groupMax}
                  value={from}
                  onChange={(e) => {
                    setFrom(Number(e.target.value));
                    setCategory("");
                  }}
                />
              </label>
              <label>
                Do otázky
                <input
                  type="number"
                  min={from}
                  max={groupMax}
                  value={to}
                  onChange={(e) => {
                    setTo(Number(e.target.value));
                    setCategory("");
                  }}
                />
              </label>
            </div>
            <label>
              nebo podle tématu
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">Vlastní interval</option>
                {groupCategories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </>
        )}
        {mode === "problems" && (
          <p>
            Připraveno k opakování: {reviewQuestions.length}. V nabídce jsou
            ručně označené otázky a otázky, kterým uběhl interval.
          </p>
        )}
        {mode === "full" && <p>Všech 62 otázek bez časového limitu.</p>}
        {mode === "fullZt" && (
          <p>
            Všech {ztQuestions.length} otázek ze {trainingSets.length} sad bez
            časového limitu.
          </p>
        )}
        {mode === "fullSet" && (
          <p>
            {practiceSet.label} · otázek v sadě: {practiceSet.questions.length}.
            Bez časového limitu.
          </p>
        )}
        {!examConfig && (
          <>
            <SwitchControl
              label="Okamžité vyhodnocení po odpovědi"
              checked={immediate}
              onChange={setImmediate}
            />
            <SwitchControl
              label="Náhodné pořadí"
              checked={store.settings.shuffle}
              onChange={(shuffle) =>
                setStore((s) => ({
                  ...s,
                  settings: { ...s.settings, shuffle },
                }))
              }
            />
          </>
        )}
        {notice && (
          <p role="alert" className="alert">
            {notice}
          </p>
        )}
        <button
          className="primary config-start"
          disabled={
            (mode === "problems" && !reviewQuestions.length) ||
            (mode === "group" &&
              (!groupSelection.length ||
                (!category &&
                  (from < groupMin ||
                    to > groupMax ||
                    !Number.isInteger(from) ||
                    !Number.isInteger(to)))))
          }
          onClick={() => start(mode)}
        >
          <Play size={17} />
          {examConfig ? "Zahájit test" : "Spustit procvičování"}
        </button>
      </>
    );
  }
  return (
    <div className="app">
      <header className="site-header">
        <div className="header-inner">
          <a
            href="#"
            className="brand"
            aria-label="MPC-BEZ · přehled"
            onClick={(event) => {
              event.preventDefault();
              setPage("home");
            }}
          >
            <Zap size={19} aria-hidden="true" />
            MPC-BEZ
          </a>
          <nav aria-label="Hlavní navigace">
            {nav.map(({ id, label }) => (
              <button
                key={id}
                aria-current={page === id ? "page" : undefined}
                onClick={() => {
                  setPage(id === "study" && page === "study" ? "home" : id);
                  setCategory("");
                }}
              >
                {label}
              </button>
            ))}
          </nav>
          <button
            className="theme-toggle"
            type="button"
            aria-label="Tmavý režim"
            aria-pressed={store.settings.dark}
            title={
              store.settings.dark
                ? "Přepnout na světlý režim"
                : "Přepnout na tmavý režim"
            }
            onClick={() => setDark(!store.settings.dark)}
          >
            {store.settings.dark ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </div>
      </header>
      <main>
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        {hasKtOverrides && (
          <p className="alert">
            Nové pokusy používají u všech otázek KT první možnost z původního
            seznamu. Tvoje dřívější lokální úpravy KT zůstaly v záloze postupu.
          </p>
        )}
        {page === "home" && (
          <section
            className="course-intro"
            aria-label="Bezpečnost v elektrotechnice"
          >
            <div className="course-mark" aria-hidden="true">
              <Zap size={32} />
            </div>
            <div>
              <p className="course-name">Bezpečnost v elektrotechnice</p>
              <p>Procvičuj po skupinách a ověř si znalosti v simulaci.</p>
            </div>
          </section>
        )}
        {page !== "settings" && page !== "stats" && (
          <div className="section-switch" role="group" aria-label="Typ testu">
            {[
              { id: "kt", label: "Kontrolní test", count: ktQuestions.length },
              { id: "zt", label: "Zápočtový test", count: ztQuestions.length },
            ].map(({ id, label, count }) => (
              <button
                key={id}
                type="button"
                aria-label={label}
                aria-pressed={section === id}
                onClick={() => switchSection(id === "kt" ? "kt" : "zt")}
              >
                <span>{label}</span>
                <small>{count} otázek</small>
              </button>
            ))}
          </div>
        )}
        {active && page !== "quiz" && (
          <div className="resume-row">
            <div>
              <strong>Rozpracovaný test</strong>
              <p>
                {active.title} · {active.answers.length} z{" "}
                {active.questions.length} zodpovězeno
              </p>
            </div>
            <button onClick={() => setPage("quiz")}>Pokračovat v testu</button>
          </div>
        )}
        {page === "home" && (
          <>
            <h1 className="sr-only" ref={heading} tabIndex={-1}>
              {isZtSection ? "Zápočtový test" : "Kontrolní test"}
            </h1>
            <div className="practice-actions">
              <PracticeCard
                icon={<ListChecks size={22} />}
                title="Procvičování podle skupin"
                description={
                  isZtSection
                    ? "Bloky po deseti, vlastní rozsah nebo téma"
                    : "Pět původních skupin, vlastní rozsah nebo téma"
                }
                expanded={homePanel === "groups"}
                onClick={() => toggleHomePanel("groups")}
              />
              <PracticeCard
                icon={<Target size={22} />}
                title={isZtSection ? FINAL_TITLE : CONTROL_TITLE}
                description={
                  isZtSection
                    ? includeExtraQuestions
                      ? `${FINAL_COUNT - FINAL_EXTRA_COUNT} z KT a VUT + ${FINAL_EXTRA_COUNT} navíc · ${FINAL_MINUTES} minut`
                      : `${FINAL_COUNT} z ${ztQuestions.length} otázek · ${FINAL_MINUTES} minut`
                    : `${CONTROL_COUNT} náhodných otázek z ${ktQuestions.length}`
                }
                expanded={homePanel === "simulation"}
                onClick={() => toggleHomePanel("simulation")}
              />
              <PracticeCard
                icon={<Layers3 size={22} />}
                title={
                  isZtSection ? practiceTitles.fullZt : practiceTitles.full
                }
                description={
                  isZtSection
                    ? `Všech ${ztQuestions.length} otázek v jednom tréninku`
                    : `Všech ${ktQuestions.length} otázek v jednom testu`
                }
                expanded={homePanel === "training"}
                onClick={() => toggleHomePanel("training")}
              />
            </div>
            <div id="practice-panel" hidden={!homePanel}>
              {homePanel === "groups" && (
                <div className="panel practice-panel">
                  {isZtSection && renderExtraSwitch()}
                  <div className="review-practice">
                    <button
                      onClick={() => openConfig("problems")}
                      disabled={!reviewQuestions.length}
                      aria-describedby="review-practice-summary"
                    >
                      <RotateCcw size={17} /> {practiceTitles.problems}
                    </button>
                    <p id="review-practice-summary">
                      {reviewQuestions.length
                        ? `Připraveno k opakování: ${reviewQuestions.length}`
                        : `Po chybě za ${REVIEW_INCORRECT_MINUTES} minut, po správné odpovědi za ${REVIEW_CORRECT_MINUTES} minut. Označené otázky můžeš opakovat hned.`}
                    </p>
                  </div>
                  {isZtSection ? (
                    <>
                      <div className="practice-heading">
                        <div>
                          <h2 id="block-title">Procvičování po 10 otázkách</h2>
                          <p className="muted">
                            {practiceSet.questions.length} otázek ve výběru
                          </p>
                        </div>
                        <label>
                          Sada pro procvičování
                          <select
                            value={practiceSetId}
                            onChange={(e) => setPracticeSetId(e.target.value)}
                          >
                            {allSets.map((set) => (
                              <option value={set.id} key={set.id}>
                                {set.label} ({set.questions.length})
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <div className="block-actions">
                        <button onClick={() => openConfig("group")}>
                          Vlastní rozsah nebo téma
                        </button>
                        {practiceSet.id !== "all" && (
                          <button onClick={() => openConfig("fullSet")}>
                            {practiceTitles.fullSet}
                          </button>
                        )}
                      </div>
                      <section
                        className="practice-list"
                        aria-labelledby="block-title"
                      >
                        {Array.from({ length: blockCount }, (_, index) => {
                          const titles = [
                            practiceSet.label,
                            ...(practiceSet.legacyLabels ?? []),
                          ].map((label) => blockTitle(index, label));
                          const [latest, previous] = store.history
                            .filter((h) => titles.includes(h.title))
                            .slice(0, 2);
                          return (
                            <button
                              key={index}
                              onClick={() =>
                                start("block", { blockIndex: index })
                              }
                            >
                              <strong>Otázky {blockRange(index)}</strong>
                              {latest && (
                                <span>
                                  Naposledy {fmt(historyRate(latest))}
                                  {previous &&
                                    ` · Dříve ${fmt(historyRate(previous))}`}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </section>
                    </>
                  ) : (
                    <>
                      <div className="practice-heading">
                        <h2 id="kt-groups-title">Procvičování podle skupin</h2>
                      </div>
                      <section
                        className="practice-list"
                        aria-labelledby="kt-groups-title"
                      >
                        {groups.map(([first, last]) => {
                          const groupStats = stats(
                            store.answers.filter(({ questionId }) => {
                              const number = questionNumber(questionId);
                              return number >= first && number <= last;
                            }),
                          );
                          return (
                            <button
                              key={first}
                              onClick={() =>
                                start("group", { preset: [first, last] })
                              }
                            >
                              <strong>
                                Otázky {first}–{last}
                              </strong>
                              {groupStats.rate !== null && (
                                <span>Úspěšnost {fmt(groupStats.rate)}</span>
                              )}
                            </button>
                          );
                        })}
                      </section>
                      <button
                        className="custom-practice"
                        onClick={() => openConfig("group")}
                      >
                        Vlastní rozsah nebo téma
                      </button>
                    </>
                  )}
                </div>
              )}
              {homePanel === "simulation" && (
                <section
                  className="panel practice-panel"
                  aria-labelledby="config-title"
                >
                  {renderTestConfig(isZtSection ? "final" : "control")}
                </section>
              )}
              {homePanel === "training" && (
                <section
                  className="panel practice-panel"
                  aria-labelledby="config-title"
                >
                  {renderTestConfig(isZtSection ? "fullZt" : "full")}
                </section>
              )}
            </div>
          </>
        )}
        {page === "quiz" && active && q && (
          <div className="quiz-wrap">
            <button className="text-button" onClick={() => setPage("home")}>
              <ChevronLeft size={16} /> Uložit a zpět na přehled
            </button>
            <div className="section-title">
              <h1 ref={heading} tabIndex={-1}>
                {active.title}
              </h1>
              {active.deadline && (
                <div className="timer" role="timer" aria-label="Zbývající čas">
                  <Clock size={17} />
                  {Math.floor(secondsLeft / 60)}:
                  {String(secondsLeft % 60).padStart(2, "0")}
                </div>
              )}
            </div>
            <div className="quiz-progress">
              <span>
                Otázka {active.index + 1} z {active.questions.length}
              </span>
              <span>
                {active.immediate
                  ? `${activeStats.correct} správně · ${activeStats.incorrect} chybně · ${activeStats.ungraded} nehodnoceno`
                  : `${active.answers.length} zodpovězeno · vyhodnocení na konci`}
              </span>
            </div>
            {active.questions.some(
              (question) =>
                question.keyRevision !== currentKeyRevision(question),
            ) && (
              <p className="alert">
                Tento test používá starší revizi klíče a zachovává tehdejší
                hodnocení. Pro aktuální klíč KT zahaj nový test.
              </p>
            )}
            <progress
              max={active.questions.length}
              value={active.answers.length}
            />
            <article className="question-card">
              <div className="question-meta">
                <span>
                  #{q.originalNumber} · {q.category}
                </span>
                {!isExam && renderStatus(q)}
                <button
                  aria-label="Označit jako obtížnou"
                  aria-pressed={!!store.progress[q.id]?.manuallyFlagged}
                  className={
                    store.progress[q.id]?.manuallyFlagged
                      ? "flag marked"
                      : "flag"
                  }
                  onClick={() => flag(q.id)}
                >
                  <Flag size={19} />
                </button>
              </div>
              <h2>{q.question}</h2>
              <div className="answers">
                {q.options.map((o, i) => {
                  const reveal = !!selected && active.immediate;
                  return (
                    <button
                      key={o.id}
                      disabled={!!selected && !isExam}
                      aria-pressed={selected?.answerId === o.id}
                      className={`answer ${selected?.answerId === o.id ? "chosen" : ""} ${reveal && selected.correct !== null && q.correctAnswerId === o.id ? "correct" : ""} ${reveal && selected.correct === false && selected.answerId === o.id ? "incorrect" : ""}`}
                      onClick={() => choose(o.id)}
                    >
                      <span className="answer-key">{i + 1}</span>
                      {o.text}
                      {reveal &&
                        selected.correct !== null &&
                        q.correctAnswerId === o.id && <Check size={20} />}
                    </button>
                  );
                })}
              </div>
              <div aria-live="polite">
                {selected && active.immediate && (
                  <div
                    className={`feedback ${selected.correct === false ? "bad" : selected.correct === null ? "neutral" : ""}`}
                  >
                    <strong>
                      {selected.correct === null
                        ? "Uloženo bez hodnocení"
                        : selected.correct
                          ? "Správná odpověď podle klíče"
                          : "Nesprávná odpověď"}
                    </strong>
                    {questionDetails(q)}
                  </div>
                )}
                {selected && !active.immediate && (
                  <p className="muted">
                    Odpověď uložena. Vyhodnocení se zobrazí po dokončení.
                  </p>
                )}
              </div>
              {isExam ? (
                <div className="exam-controls">
                  <button
                    disabled={active.index === 0}
                    onClick={() => goToQuestion(active.index - 1)}
                  >
                    Předchozí
                  </button>
                  <button
                    disabled={active.index === active.questions.length - 1}
                    onClick={() => goToQuestion(active.index + 1)}
                  >
                    Další otázka
                  </button>
                  <button className="primary" onClick={complete}>
                    Odevzdat test
                  </button>
                </div>
              ) : (
                <div className="question-footer">
                  <small>Klávesy 1–3 · Enter pro pokračování</small>
                  <button
                    className="primary"
                    disabled={!selected}
                    onClick={next}
                  >
                    {active.index === active.questions.length - 1
                      ? "Dokončit test"
                      : "Další otázka"}
                    <ArrowRight size={17} />
                  </button>
                </div>
              )}
            </article>
            {isExam ? (
              <nav className="exam-map" aria-label="Přechod na otázku">
                {active.questions.map((question, index) => {
                  const answered = active.answers.some(
                    (a) => a.questionId === question.id,
                  );
                  return (
                    <button
                      key={question.id}
                      aria-label={`Otázka ${index + 1}, ${answered ? "zodpovězena" : "nezodpovězena"}`}
                      aria-current={index === active.index ? "step" : undefined}
                      className={answered ? "answered" : ""}
                      onClick={() => goToQuestion(index)}
                    >
                      {index + 1}
                    </button>
                  );
                })}
              </nav>
            ) : (
              <p className="muted quiz-note">
                {isCurrentKtKey(q)
                  ? "Klíč KT boduje první možnost z původního seznamu. Možnosti jsou v testu promíchané."
                  : q.answerStatus.startsWith("provisional")
                    ? "Hodnoceno podle předběžného pracovního klíče z JSONu. Nejde o oficiálně potvrzenou správnost."
                    : q.answerStatus === "needs_review" ||
                        q.correctAnswerId === null
                      ? "Tato otázka má nejasný nebo sporný klíč a nezapočítá se do úspěšnosti."
                      : q.keySource === "moodle"
                        ? "Klíč pochází z vyhodnocení pokusu v Moodle."
                        : "Klíč slouží pro studium."}
              </p>
            )}
          </div>
        )}
        {page === "result" && result && (
          <>
            <div className="page-heading">
              <div>
                <h1 ref={heading} tabIndex={-1}>
                  Výsledek testu
                </h1>
                <p>
                  {result.title} ·{" "}
                  {new Date(result.finishedAt).toLocaleString("cs-CZ")}
                </p>
              </div>
            </div>
            <ResultSummary result={result} />
            <div className="actions">
              <button className="primary" onClick={() => setPage("home")}>
                Zpět na přehled <ArrowRight size={17} />
              </button>
              <button
                onClick={() => openConfig("problems")}
                disabled={!reviewQuestions.length}
              >
                Zopakovat otázky
              </button>
            </div>
            <h2>Rozbor odpovědí</h2>
            {result.questions.map((question) => {
              const a = result.answers.find(
                (a) => a.questionId === question.id,
              );
              return (
                <article className="study-card" key={question.id}>
                  <div className="question-meta">
                    <span>#{question.originalNumber}</span>
                    {renderStatus(question)}
                    <span>
                      {!a
                        ? "Nezodpovězeno"
                        : a.correct === null
                          ? "Nehodnoceno"
                          : a.correct
                            ? "Správně"
                            : "Chybně"}
                    </span>
                  </div>
                  <h3>{question.question}</h3>
                  {a && (
                    <p>
                      Tvoje odpověď:{" "}
                      {question.options.find((o) => o.id === a.answerId)?.text}
                    </p>
                  )}
                  {questionDetails(question)}
                </article>
              );
            })}
          </>
        )}
        {page === "study" && (
          <>
            <button
              className="text-button study-back"
              onClick={() => setPage("home")}
            >
              <ChevronLeft size={16} /> Zpět na procvičování
            </button>
            <div className="page-heading">
              <div>
                <h1 ref={heading} tabIndex={-1}>
                  Přehled otázek
                </h1>
              </div>
              <button onClick={() => setShowKey(!showKey)}>
                <BookOpen size={17} />
                {showKey ? "Skrýt odpovědi" : "Ukázat odpovědi"}
              </button>
            </div>
            {isZtSection && renderExtraSwitch()}
            <div className="filters">
              <input
                aria-label="Vyhledat otázku"
                placeholder="Hledat v otázkách a odpovědích…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <select
                aria-label="Téma"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">Všechna témata</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <select
                aria-label="Skupina"
                value={range}
                onChange={(e) => setRange(e.target.value)}
              >
                <option value="all">Všechny skupiny</option>
                {isZtSection &&
                  trainingSets.map((set) => (
                    <option key={set.id} value={set.id}>
                      {set.label}
                    </option>
                  ))}
                {groups.map(([a, b], i) => (
                  <option key={a} value={i}>
                    {a}–{b}
                  </option>
                ))}
              </select>
              <select
                aria-label="Stav zvládnutí"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="all">Všechny stavy</option>
                <option value="problems">Problémové</option>
                <option value="mastered">Zvládnuté</option>
                <option value="unseen">Neprozkoumané</option>
                <option value="review">K potvrzení / revizi</option>
              </select>
            </div>
            <p className="muted">
              Zobrazeno {visible.length} z {scoped.length} otázek
            </p>
            {!visible.length && (
              <div className="empty">Žádné otázky neodpovídají filtrům.</div>
            )}
            {visible.map((question) => (
              <article className="study-card" key={question.id}>
                <div className="question-meta">
                  <span>
                    #{question.originalNumber} · {question.category}
                  </span>
                  {renderStatus(question)}
                  <button
                    className={
                      store.progress[question.id]?.manuallyFlagged
                        ? "flag marked"
                        : "flag"
                    }
                    aria-label={`Obtížná otázka ${question.originalNumber}`}
                    aria-pressed={
                      !!store.progress[question.id]?.manuallyFlagged
                    }
                    onClick={() => flag(question.id)}
                  >
                    <Flag size={17} />
                  </button>
                </div>
                <h3>{question.question}</h3>
                <ul className="study-options">
                  {question.options.map((o) => (
                    <li
                      key={o.id}
                      className={
                        showKey &&
                        question.answerStatus !== "needs_review" &&
                        question.correctAnswerId === o.id
                          ? question.answerStatus === "verified" ||
                            isCurrentKtKey(question)
                            ? "key-correct"
                            : "key-provisional"
                          : ""
                      }
                    >
                      <span>{o.id.toUpperCase()}</span>
                      {o.text}
                      {showKey &&
                        (question.answerStatus === "verified" ||
                          isCurrentKtKey(question)) &&
                        question.correctAnswerId === o.id && (
                          <Check size={16} />
                        )}
                    </li>
                  ))}
                </ul>
                {showKey && questionDetails(question)}
                <div className="study-bottom">
                  <small>
                    {store.progress[question.id]?.attempts ?? 0} hodnocených
                    pokusů ·{" "}
                    {fmt(
                      stats(
                        store.answers.filter(
                          (a) => a.questionId === question.id,
                        ),
                      ).rate,
                    )}
                  </small>
                  {!isKt(question) && question.keySource !== "moodle" && (
                    <button
                      className="text-button"
                      onClick={() => setEditing({ ...question })}
                    >
                      Upravit lokální klíč
                    </button>
                  )}
                </div>
              </article>
            ))}
          </>
        )}
        {page === "stats" && (
          <>
            <div className="page-heading">
              <div>
                <h1 ref={heading} tabIndex={-1}>
                  Moje výsledky
                </h1>
                <p>
                  Celková úspěšnost a úspěšnost v sadách vycházejí z hodnocených
                  odpovědí. Skóre simulace započítává i vynechané otázky.
                </p>
              </div>
            </div>
            <section className="stats-grid">
              <Stat
                icon={<BookOpen />}
                value={String(summary.total)}
                label={`Odpovědi celkem · unikátní otázky: ${summary.unique}`}
              />
              <Stat
                icon={<Target />}
                value={fmt(summary.rate)}
                label="Celková úspěšnost"
              />
              <Stat
                icon={<Flag />}
                value={String(
                  all.filter((q) => isProblem(store.progress[q.id])).length,
                )}
                label="Problémových otázek"
                tone="orange"
              />
              <Stat
                icon={<ShieldCheck />}
                value={String(masteredCount)}
                label="Zvládnuto ve 3 různých dnech"
              />
            </section>
            <TrainingStats
              answers={store.answers}
              pending={isExam ? active?.answers : undefined}
            />
            <div className="panel">
              <h2>Vývoj úspěšnosti</h2>
              {store.history.some((h) => historyRate(h) !== null) ? (
                <div
                  className="chart"
                  aria-label="Úspěšnost posledních 14 testů"
                >
                  {store.history
                    .slice(0, 14)
                    .reverse()
                    .map((h, i) => {
                      const rate = historyRate(h);
                      return (
                        <div className="chart-column" key={h.id}>
                          <span>{fmt(rate)}</span>
                          <div className="chart-track">
                            <i style={{ height: `${rate ?? 0}%` }} />
                          </div>
                          <small>{i + 1}. test</small>
                        </div>
                      );
                    })}
                </div>
              ) : (
                <div className="empty">
                  Dokonči první hodnocený test a sleduj svůj pokrok.
                </div>
              )}
            </div>
            <details className="panel trend-details">
              <summary>Vývoj úspěšnosti v testech</summary>
              {store.history.some((h) => historyRate(h) !== null) ? (
                <div
                  className="chart"
                  aria-label="Úspěšnost posledních 14 testů"
                >
                  {store.history
                    .slice(0, 14)
                    .reverse()
                    .map((h, i) => {
                      const rate = historyRate(h);
                      return (
                        <div className="chart-column" key={h.id}>
                          <span>{fmt(rate)}</span>
                          <div className="chart-track">
                            <i style={{ height: `${rate ?? 0}%` }} />
                          </div>
                          <small>{i + 1}. test</small>
                        </div>
                      );
                    })}
                </div>
              ) : (
                <div className="empty">
                  Dokonči první hodnocený test a sleduj svůj pokrok.
                </div>
              )}
            </details>
            <div className="bottom-grid">
              <div className="panel">
                <h3>Úspěšnost podle skupin KT</h3>
                {groups.map(([a, b]) => (
                  <div className="group-row" key={a}>
                    <span>
                      Otázky {a}–{b}
                    </span>
                    <strong>
                      {fmt(
                        stats(
                          store.answers.filter(
                            (x) =>
                              questionNumber(x.questionId) >= a &&
                              questionNumber(x.questionId) <= b,
                          ),
                        ).rate,
                      )}
                    </strong>
                  </div>
                ))}
                {summary.ungraded > 0 && (
                  <p className="muted">
                    Odpovědi bez hodnocení: {summary.ungraded}
                  </p>
                )}
              </div>
              <div className="panel">
                <h3>Nejčastější chyby</h3>
                {Object.values(store.progress)
                  .filter(
                    (p) => p.incorrect > 0 && ztQuestionIds.has(p.questionId),
                  )
                  .sort((a, b) => b.incorrect - a.incorrect)
                  .slice(0, 5)
                  .map((p) => (
                    <button
                      className="mistake"
                      key={p.questionId}
                      onClick={() => {
                        if (!p.questionId.startsWith("bez-"))
                          switchSection("zt");
                        setQuery(
                          all.find((q) => q.id === p.questionId)!.question,
                        );
                        setCategory("");
                        setRange("all");
                        setFilter("all");
                        setPage("study");
                      }}
                    >
                      <span>
                        #{questionNumber(p.questionId)}{" "}
                        {all.find((q) => q.id === p.questionId)?.question}
                      </span>
                      <b>{p.incorrect}×</b>
                    </button>
                  ))}
                {!Object.values(store.progress).some((p) => p.incorrect) && (
                  <p className="muted">Zatím tu žádné chyby nejsou.</p>
                )}
              </div>
            </div>
            <h2>Historie testů</h2>
            {!store.history.length && (
              <div className="empty">Tvé dokončené testy najdeš tady.</div>
            )}
            {store.history.map((h) => (
              <button
                className="history-row"
                key={h.id}
                onClick={() => {
                  setResult(h);
                  setPage("result");
                }}
              >
                <span>
                  <strong>{h.title}</strong>
                  <small>
                    {new Date(h.finishedAt).toLocaleString("cs-CZ")} ·{" "}
                    {h.answers.length}/{h.questions.length} odpovědí
                  </small>
                </span>
                <b>{fmt(historyRate(h))}</b>
                <ArrowRight size={18} />
              </button>
            ))}
          </>
        )}
        {page === "settings" && (
          <>
            <div className="page-heading">
              <div>
                <h1 ref={heading} tabIndex={-1}>
                  Nastavení
                </h1>
                <p>
                  Tvá data zůstávají v tomto prohlížeči. Zálohou je přeneseš na
                  jiné zařízení.
                </p>
              </div>
            </div>
            <section className="panel settings-panel">
              <h2>Procvičování</h2>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={store.settings.dark}
                  onChange={(e) => setDark(e.target.checked)}
                />
                Tmavý režim
              </label>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={store.settings.shuffle}
                  onChange={(e) =>
                    setStore((s) => ({
                      ...s,
                      settings: { ...s.settings, shuffle: e.target.checked },
                    }))
                  }
                />
                Náhodné pořadí otázek
              </label>
              {hasReviewQuestions && (
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={store.settings.excludeNeedsReview}
                    onChange={(e) =>
                      setStore((s) => ({
                        ...s,
                        settings: {
                          ...s.settings,
                          excludeNeedsReview: e.target.checked,
                        },
                      }))
                    }
                  />
                  Vynechat otázky s nehodnoceným lokálním klíčem
                </label>
              )}
              <p className="muted">Možnosti odpovědí se promíchávají vždy.</p>
            </section>
            <section className="panel settings-panel">
              <h2>Zálohy a databáze</h2>
              <div className="actions">
                <button onClick={() => download("mpc-bez-postup.json", store)}>
                  <Download size={17} />
                  Exportovat postup
                </button>
                <button onClick={() => upload.current?.click()}>
                  <Upload size={17} />
                  Importovat postup
                </button>
                <button
                  onClick={() =>
                    download("mpc-bez-otazky.json", {
                      version: 1,
                      questions: all,
                    })
                  }
                >
                  <Download size={17} />
                  Exportovat otázky
                </button>
              </div>
              <input
                hidden
                ref={upload}
                type="file"
                accept=".json,application/json"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  try {
                    if (file.size > 20_000_000)
                      throw Error("Záloha je příliš velká.");
                    const imported = parseStore(await file.text());
                    if (
                      window.confirm(
                        "Import nahradí současný postup i lokální úpravy klíče. Pokračovat?",
                      )
                    ) {
                      setStore(imported);
                      setBlocked(false);
                      setNotice("Záloha byla úspěšně obnovena.");
                    }
                  } catch (err) {
                    setNotice(
                      err instanceof Error
                        ? err.message
                        : "Import se nepodařil.",
                    );
                  }
                }}
              />
              {blocked && (
                <button
                  onClick={() =>
                    download(
                      "mpc-bez-puvodni-zaznam.json",
                      localStorage.getItem("mpc-bez-v1"),
                    )
                  }
                >
                  Stáhnout původní nečitelný záznam
                </button>
              )}
              <p role="status">{notice}</p>
            </section>
            <section className="panel settings-panel">
              <h2>Jak funguje klíč a opakování?</h2>
              <p>
                U všech 62 původních otázek KT aplikace boduje první možnost z
                dodaného PDF podle tréninkového klíče. Možnosti při testu
                promíchá a hodnotí podle ID volby. Nové autorské otázky mají
                vlastní klíč a zdroje v rozboru.
              </p>
              <p>
                <a
                  className="text-button"
                  href="https://github.com/kafcoo/mpc-bez-quiz/blob/main/src/data/MPC-BEZ_otazky_klic.json"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Výchozí databáze a poznámky ke klíči ↗
                </a>
              </p>
              <p>
                <a
                  className="text-button"
                  href="https://github.com/kafcoo/mpc-bez-quiz/blob/main/docs/kontrola-2026-11-10.md"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Odborné posouzení původních otázek z 10. 11. 2026 ↗
                </a>
              </p>
              <p>
                U autorských otázek můžeš upravit klíč pro vlastní procvičování
                v tomto prohlížeči. Klíč KT je jednotný.
              </p>
              <p>
                V režimu Zopakovat otázky se otázka nabídne za{" "}
                {REVIEW_INCORRECT_MINUTES} minut po chybě a za{" "}
                {REVIEW_CORRECT_MINUTES} minut po správné odpovědi. Ručně
                označenou otázku můžeš opakovat hned.
              </p>
              <p>
                Zvládnutí vyžaduje alespoň tři správné odpovědi za sebou ve
                třech různých dnech.
              </p>
            </section>
            <section className="panel settings-panel">
              <h2>Reset statistik</h2>
              <p>
                Reset vymaže statistiky, historii, obtížné otázky a rozpracovaný
                test. Lokální klíč a nastavení zachová.
              </p>
              <button
                className="danger"
                onClick={() => {
                  if (
                    window.confirm(
                      "Opravdu vymazat veškerý postup? Tuto akci nelze vrátit.",
                    )
                  ) {
                    setStore((s) => ({
                      ...fresh(),
                      overrides: s.overrides,
                      settings: s.settings,
                    }));
                    setBlocked(false);
                    setNotice("Statistiky byly vymazány.");
                  }
                }}
              >
                <RotateCcw size={17} />
                Resetovat statistiky
              </button>
            </section>
          </>
        )}
      </main>
      {config && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfig(null);
          }}
        >
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-config-title"
          >
            <button
              autoFocus
              className="modal-close"
              aria-label="Zavřít nastavení testu"
              onClick={() => setConfig(null)}
            >
              <X size={20} />
            </button>
            {renderTestConfig(config, "modal-config-title")}
          </section>
        </div>
      )}
      {editing && (
        <div className="modal-overlay">
          <form
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-title"
            onSubmit={(e) => {
              e.preventDefault();
              setStore((s) => ({
                ...s,
                overrides: {
                  ...s.overrides,
                  [editing.id]: {
                    ...editing,
                    keyRevision: currentKeyRevision(editing),
                    reviewedAt: undefined,
                    reviewVerdict: undefined,
                    sourceSupportedAnswerId: undefined,
                  },
                },
              }));
              setEditing(null);
            }}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Zavřít editor"
              onClick={() => setEditing(null)}
            >
              <X size={20} />
            </button>
            <h2 id="edit-title">
              Lokální klíč · otázka {editing.originalNumber}
            </h2>
            <p>{editing.question}</p>
            <label>
              Správná odpověď
              <select
                autoFocus
                value={editing.correctAnswerId ?? ""}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    correctAnswerId: e.target.value || null,
                    answerStatus: e.target.value
                      ? editing.answerStatus
                      : "needs_review",
                  })
                }
              >
                <option value="">Neurčena · nehodnotit</option>
                {editing.options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.id.toUpperCase()}: {o.text}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Stav ověření
              <select
                value={editing.answerStatus}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    answerStatus: e.target.value as Question["answerStatus"],
                  })
                }
              >
                <option value="needs_review">K ověření</option>
                <option value="provisional">Pracovní návrh</option>
                <option value="provisional_ambiguous">
                  Předběžné · nejednoznačné
                </option>
                <option value="verified" disabled={!editing.correctAnswerId}>
                  Posouzeno / lokálně ověřeno
                </option>
              </select>
            </label>
            <label>
              Vysvětlení
              <textarea
                required
                value={editing.explanation}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    explanation: e.target.value,
                    answerNote: e.target.value,
                  })
                }
              />
            </label>
            <label>
              Poznámka a zdroj ověření
              <textarea
                value={editing.note ?? ""}
                onChange={(e) =>
                  setEditing({ ...editing, note: e.target.value })
                }
              />
            </label>
            <p className="muted">
              Změna platí pro tento prohlížeč a nové testy. Na spolužáky se
              nepřenese.
            </p>
            <button className="primary wide">Uložit lokální změnu</button>
            {store.overrides[editing.id] && (
              <button
                type="button"
                className="wide"
                onClick={() => {
                  setStore((s) => {
                    const overrides = { ...s.overrides };
                    delete overrides[editing.id];
                    return { ...s, overrides };
                  });
                  setEditing(null);
                }}
              >
                Obnovit klíč z výchozího JSONu
              </button>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
function SwitchControl({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <label className="switch-option">
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        aria-labelledby={id}
        aria-describedby={description ? `${id}-description` : undefined}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="switch-copy">
        <strong id={id}>{label}</strong>
        {description && <span id={`${id}-description`}>{description}</span>}
      </span>
      <span className="switch-track" aria-hidden="true" />
    </label>
  );
}

function PracticeCard({
  icon,
  title,
  description,
  onClick,
  expanded,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  onClick: () => void;
  expanded: boolean;
}) {
  const descriptionId = useId();
  return (
    <button
      type="button"
      className="practice-card"
      aria-label={title}
      aria-describedby={descriptionId}
      aria-expanded={expanded}
      aria-controls="practice-panel"
      onClick={onClick}
    >
      <span className="practice-icon" aria-hidden="true">
        {icon}
      </span>
      <span>
        <strong>{title}</strong>
        <small id={descriptionId}>{description}</small>
      </span>
    </button>
  );
}

const dayLabel = new Intl.DateTimeFormat("cs-CZ", {
  weekday: "short",
  day: "numeric",
  month: "numeric",
  year: "numeric",
});

function TrainingStats({
  answers,
  pending = [],
}: {
  answers: Answer[];
  pending?: Answer[];
}) {
  const days = new Map<number, Answer[]>();
  const byQuestion = new Map<string, Answer[]>();
  for (const answer of [...answers, ...pending]) {
    const day = new Date(answer.at).setHours(0, 0, 0, 0);
    const list = days.get(day) ?? [];
    list.push(answer);
    days.set(day, list);
  }
  for (const answer of answers) {
    const list = byQuestion.get(answer.questionId) ?? [];
    list.push(answer);
    byQuestion.set(answer.questionId, list);
  }
  const sets = questionSets.map((set) => ({
    ...set,
    summary: stats(set.questions.flatMap(({ id }) => byQuestion.get(id) ?? [])),
  }));
  return (
    <div className="training-grid">
      <section className="panel" aria-labelledby="by-set-title">
        <h2 id="by-set-title">Úspěšnost podle sad</h2>
        <ul className="dataset-stats">
          {sets.map(({ id, label, questions, summary }) => (
            <li key={id}>
              <div>
                <strong>{label}</strong>
                <b>{fmt(summary.rate)}</b>
              </div>
              {summary.rate !== null && (
                <progress
                  aria-label={`Úspěšnost · ${label}`}
                  max={100}
                  value={summary.rate}
                />
              )}
              <small>
                {summary.unique} z {questions.length} otázek vyzkoušeno ·
                Hodnocené odpovědi: {summary.graded}
              </small>
            </li>
          ))}
        </ul>
      </section>
      <section className="panel" aria-labelledby="activity-title">
        <h2 id="activity-title">
          <CalendarDays size={20} /> Dny tréninku
        </h2>
        {days.size ? (
          <ul className="activity-list">
            {[...days]
              .sort(([a], [b]) => b - a)
              .map(([day, list]) => {
                const summary = stats(list);
                return (
                  <li key={day}>
                    <strong>{dayLabel.format(day)}</strong>
                    <span>Odpovědi: {summary.total}</span>
                    <b>{fmt(summary.rate)}</b>
                  </li>
                );
              })}
          </ul>
        ) : (
          <p className="muted">
            Dny, kdy odpovíš alespoň na jednu otázku, se zobrazí tady.
          </p>
        )}
      </section>
    </div>
  );
}

function Stat({
  icon,
  value,
  label,
  tone = "green",
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
  tone?: string;
}) {
  return (
    <div className={`stat ${tone}`}>
      <span className="stat-icon">{icon}</span>
      <div>
        <strong>{value}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}
function ResultSummary({ result }: { result: Result }) {
  const s = stats(result.answers);
  const isExam = !!result.mode;
  return (
    <>
      <p className="muted">
        {result.mode === "final" &&
          `Tréninkový cíl je ${FINAL_TARGET} z ${FINAL_COUNT} bodů. `}
        {isExam
          ? "Za správnou odpověď je jeden bod, za chybnou nebo vynechanou nula."
          : "Výsledek vychází z klíče uloženého při zahájení testu."}
      </p>
      <div className="stats-grid">
        <Stat
          icon={<Target />}
          value={
            isExam ? `${s.correct} / ${result.questions.length}` : fmt(s.rate)
          }
          label={isExam ? "Bodů v simulaci" : "Úspěšnost dle použitého klíče"}
        />
        <Stat
          icon={<Check />}
          value={String(s.correct)}
          label="Správných odpovědí"
        />
        <Stat
          icon={<X />}
          value={String(s.incorrect)}
          label="Chybných odpovědí"
          tone="orange"
        />
        <Stat
          icon={<BookOpen />}
          value={String(result.questions.length - s.graded)}
          label={isExam ? "Nezodpovězeno" : "Nehodnoceno / nezodpovězeno"}
        />
      </div>
    </>
  );
}
