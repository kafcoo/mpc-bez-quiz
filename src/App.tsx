import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  ChartNoAxesCombined,
  Check,
  ChevronLeft,
  Clock,
  Download,
  Flag,
  GraduationCap,
  LayoutDashboard,
  Moon,
  Play,
  RotateCcw,
  Settings,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
  Sun,
  Target,
  Upload,
  X,
  Zap,
} from "lucide-react";
import {
  answer,
  categories,
  createFinalSession,
  createSession,
  emptyProgress,
  finish,
  fresh,
  isProblem,
  load,
  mastered,
  parseStore,
  questions,
  ktQuestions,
  finalQuestions,
  supplementQuestions,
  FINAL_COUNT,
  FINAL_MINUTES,
  FINAL_TARGET,
  FINAL_TITLE,
  ORIGINAL_FINAL_TITLE,
  currentKeyRevision,
  isCurrentKtKey,
  isKt,
  isSupplement,
  questionNumber,
  save,
  stats,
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
const firstNewNumber = ktQuestions.length + 1;
const lastNewNumber = ktQuestions.length + finalQuestions.length;
const newGroups = [
  [firstNewNumber, lastNewNumber],
  ...Array.from(
    { length: Math.ceil(finalQuestions.length / 12) },
    (_, index) => {
      const first = firstNewNumber + index * 12;
      return [first, Math.min(first + 11, lastNewNumber)];
    },
  ),
];
const practiceTitles = {
  full: "Kompletní test",
  new: "Nové otázky ZT",
  supplement: "Doplňková sada",
  group: "Výběr skupiny",
  problems: "Problémové otázky",
  random: "Náhodný test",
};
type Mode = keyof typeof practiceTitles | "final" | "originalFinal";
const newQuestionCategories = [
  ...new Set(finalQuestions.map((q) => q.category)),
];
const ktCategories = [...new Set(ktQuestions.map((q) => q.category))];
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
  const [config, setConfig] = useState<Mode | null>(null);
  const timedConfig = config === "final" || config === "originalFinal";
  const [result, setResult] = useState<Result | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [range, setRange] = useState("all");
  const [filter, setFilter] = useState("all");
  const [showKey, setShowKey] = useState(false);
  const [editing, setEditing] = useState<Question | null>(null);
  const [clock, setClock] = useState(Date.now());
  const [count, setCount] = useState(10);
  const [newGroupBank, setNewGroupBank] = useState(false);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(12);
  const groupMin = newGroupBank ? firstNewNumber : 1;
  const groupMax = newGroupBank ? lastNewNumber : ktQuestions.length;
  const [minutes, setMinutes] = useState(0);
  const [immediate, setImmediate] = useState(true);
  const [topics, setTopics] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const upload = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const hasKtOverrides = Object.values(store.overrides).some(isKt);
  const all = questions.map((q) =>
    isKt(q) ? q : (store.overrides[q.id] ?? q),
  );
  const summary = stats(store.answers);
  const problems = all.filter((q) => isProblem(store.progress[q.id]));
  const masteredCount = all.filter((q) =>
    mastered(store.progress[q.id]),
  ).length;
  const active = store.active;
  const isFinal = active?.mode === "final";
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
      isFinal &&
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
    if (!active || (!selected && !isFinal)) return;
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
  function openConfig(mode: Mode, interval?: number[]) {
    if (mode === "group") {
      if (interval || newGroupBank) {
        const [first, last] = interval ?? groups[0];
        setFrom(first);
        setTo(last);
      }
      setNewGroupBank(false);
    }
    setConfig(mode);
    setNotice("");
    setCategory("");
    setTopics([]);
    setImmediate(mode !== "random");
  }
  function selectGroupBank(useNewQuestions: boolean) {
    if (useNewQuestions === newGroupBank) return;
    setNewGroupBank(useNewQuestions);
    setCategory("");
    setNotice("");
    setFrom(useNewQuestions ? firstNewNumber : groups[0][0]);
    setTo(useNewQuestions ? lastNewNumber : groups[0][1]);
  }
  function start() {
    if (!config) return;
    let pool = all;
    if (config === "full") pool = all.slice(0, ktQuestions.length);
    if (config === "new")
      pool = all.filter(
        (q) =>
          q.originalNumber >= firstNewNumber &&
          q.originalNumber <= lastNewNumber &&
          (!category || q.category === category),
      );
    if (config === "supplement") pool = all.filter(isSupplement);
    if (config === "group")
      pool = all.filter(
        (q) =>
          q.originalNumber >= groupMin &&
          q.originalNumber <= groupMax &&
          (category
            ? q.category === category
            : q.originalNumber >= from && q.originalNumber <= to),
      );
    if (config === "problems")
      pool = problems.sort(
        (a, b) =>
          (store.progress[b.id]?.incorrect ?? 0) -
          (store.progress[a.id]?.incorrect ?? 0),
      );
    if (config === "random" && topics.length)
      pool = pool.filter((q) => topics.includes(q.category));
    if (store.settings.excludeNeedsReview)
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
        isFinal
          ? "Nahradit rozpracovanou simulaci? Její neodevzdané odpovědi se ztratí."
          : "Nahradit rozpracovaný test? Dosavadní odpovědi ve statistikách zůstanou.",
      )
    )
      return;
    setStore((s) => ({
      ...s,
      active: timedConfig
        ? createFinalSession(config === "final")
        : createSession(
            pool,
            practiceTitles[config],
            config === "random" || s.settings.shuffle,
            immediate,
            config === "random" ? minutes : 0,
            config === "random" ? count : pool.length,
          ),
    }));
    setClock(Date.now());
    setConfig(null);
    setPage("quiz");
  }
  const nav = [
    { id: "home", label: "Přehled", icon: LayoutDashboard },
    { id: "study", label: "Přehled otázek", icon: BookOpen },
    { id: "stats", label: "Moje výsledky", icon: ChartNoAxesCombined },
    { id: "settings", label: "Nastavení", icon: Settings },
  ];
  const visible = all.filter(
    (q) =>
      (!query ||
        [q.question, ...q.options.map((o) => o.text)]
          .join(" ")
          .toLocaleLowerCase("cs")
          .includes(query.toLocaleLowerCase("cs"))) &&
      (!category || q.category === category) &&
      (range === "all" ||
        (range === "zt" &&
          q.originalNumber >= firstNewNumber &&
          q.originalNumber <= lastNewNumber) ||
        (range === "kt" && isKt(q)) ||
        (range === "supplement" && isSupplement(q)) ||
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
      {question.answerStatus === "verified" && question.reviewedAt
        ? "Doloženo zdrojem"
        : statusText[question.answerStatus]}
    </span>
  );
  const questionDetails = (question: Question) => (
    <div className="explanation">
      <strong>
        {question.answerStatus !== "needs_review" && question.correctAnswerId
          ? `${isCurrentKtKey(question) ? "Správná odpověď podle klíče KT" : question.answerStatus === "verified" ? "Posouzená odpověď" : "Předběžný pracovní klíč"}: ${question.options.find((o) => o.id === question.correctAnswerId)?.text}`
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
    entry.mode === "final"
      ? Math.round(
          (100 * stats(entry.answers).correct) / entry.questions.length,
        )
      : stats(entry.answers).rate;
  return (
    <div className="app">
      <aside className="sidebar">
        <a
          href="#"
          className="brand"
          aria-label="MPC-BEZ · přehled"
          onClick={(e) => {
            e.preventDefault();
            setPage("home");
          }}
        >
          <span className="brand-mark">
            <Zap size={23} fill="currentColor" />
          </span>
          <span>
            MPC-BEZ<small>STUDIJNÍ PRŮVODCE</small>
          </span>
        </a>
        <div className="course-label">TVŮJ STUDIJNÍ PROSTOR</div>
        <nav aria-label="Hlavní navigace">
          {nav.map((n) => (
            <button
              key={n.id}
              aria-label={n.label}
              className={page === n.id ? "active" : ""}
              onClick={() => {
                setPage(n.id);
                setCategory("");
              }}
            >
              <n.icon size={19} />
              {n.label}
              {n.id === "study" && (
                <span className="nav-count">{questions.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="local-note">
            <ShieldCheck size={20} />
            <div>
              Jen ty a tvůj pokrok
              <small>Bez registrace. Uloženo v prohlížeči.</small>
            </div>
          </div>
          <button
            className="theme-button"
            onClick={() =>
              setStore((s) => ({
                ...s,
                settings: { ...s.settings, dark: !s.settings.dark },
              }))
            }
          >
            {store.settings.dark ? <Sun size={18} /> : <Moon size={18} />}{" "}
            {store.settings.dark ? "Světlý režim" : "Tmavý režim"}
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <span>
            Bezpečnost v elektrotechnice{" "}
            <span className="muted">
              /{" "}
              {nav.find((n) => n.id === page)?.label ??
                (page === "quiz" ? "Procvičování" : "Výsledek testu")}
            </span>
          </span>
          <span className="top-pill">
            <span className="dot" /> Uč se vlastním tempem
          </span>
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
              seznamu. Tvoje dřívější lokální úpravy KT zůstaly v záloze
              postupu.
            </p>
          )}
          {page === "home" && (
            <>
              <div className="page-heading">
                <div>
                  <h1 ref={heading} tabIndex={-1}>
                    Bezpečně k zápočtu<span className="green">.</span>
                  </h1>
                  <p>
                    Příprava na závěrečný test MPC-BEZ a odbornou způsobilost
                    podle § 6.
                  </p>
                </div>
                <span className="semester">
                  MPC-BEZ <span>§ 6 · NV 194/2022 Sb.</span>
                </span>
              </div>
              <section className="hero">
                <div className="hero-copy">
                  <span className="hero-tag">
                    <GraduationCap size={15} /> ZÁVĚREČNÝ TEST NANEČISTO
                  </span>
                  <h2>
                    {FINAL_COUNT} otázek za {FINAL_MINUTES} minut
                  </h2>
                  <p>
                    Otázky se losují bez kvót podle sad nebo témat. Po odevzdání
                    uvidíš skóre, vysvětlení odpovědí a odkazy na zdroje.
                  </p>
                  <button
                    className="primary light"
                    onClick={() =>
                      active ? setPage("quiz") : openConfig("final")
                    }
                  >
                    {active ? "Pokračovat v testu" : "Spustit simulaci ZT"}
                  </button>
                  <small>
                    {active
                      ? `${active.answers.length} z ${active.questions.length} otázek zodpovězeno`
                      : `${questions.length} otázek ve třech sadách`}
                  </small>
                  {active && !isFinal && (
                    <button
                      className="hero-secondary"
                      onClick={() => openConfig("final")}
                    >
                      Spustit simulaci ZT
                    </button>
                  )}
                  <button
                    className="hero-secondary"
                    onClick={() => openConfig("originalFinal")}
                  >
                    Simulace ZT ze {lastNewNumber} otázek
                  </button>
                </div>
                <div className="hero-art" aria-hidden="true">
                  <div className="orbit orbit-one" />
                  <div className="orbit orbit-two" />
                  <div className="shield-illustration">
                    <ShieldCheck size={116} strokeWidth={1.15} />
                  </div>
                  <span className="spark s1">+</span>
                  <span className="spark s2">+</span>
                </div>
              </section>
              <section className="stats-grid" aria-label="Tvůj pokrok">
                <Stat
                  icon={<BookOpen />}
                  value={`${summary.unique} / ${questions.length}`}
                  label="Prozkoumaných otázek"
                />
                <Stat
                  icon={<Target />}
                  value={fmt(summary.rate)}
                  label="Celková úspěšnost"
                />
                <Stat
                  icon={<Flag />}
                  value={String(problems.length)}
                  label="K opakování"
                  tone="orange"
                />
                <Stat
                  icon={<ShieldCheck />}
                  value={String(masteredCount)}
                  label="Zvládnutých otázek"
                />
              </section>
              <div className="section-title">
                <div>
                  <h2>Procvičování</h2>
                </div>
              </div>
              <section className="mode-grid">
                {(
                  [
                    {
                      id: "full",
                      icon: BookOpen,
                      desc: "Projdi si celou původní sadu kontrolního testu.",
                      tag: "62 otázek",
                      tone: "green",
                    },
                    {
                      id: "new",
                      icon: GraduationCap,
                      desc: "Procvič celou novou sadu nebo si vyber téma.",
                      tag: `${finalQuestions.length} otázek`,
                      tone: "green",
                    },
                    {
                      id: "supplement",
                      icon: BookOpen,
                      desc: "Procvič doplnění k sítím TN a TT, zdravotnickým zařízením a bezpečné práci.",
                      tag: `${supplementQuestions.length} otázek`,
                      tone: "blue",
                    },
                    {
                      id: "group",
                      icon: SlidersHorizontal,
                      desc: "Menší porce učení. Vyber si rozsah nebo téma.",
                      tag: "Podle tebe",
                      tone: "blue",
                    },
                    {
                      id: "problems",
                      icon: RotateCcw,
                      desc: "Zaměř se na chyby a upevni si nejisté znalosti.",
                      tag: `${problems.length} k opakování`,
                      tone: "orange",
                    },
                    {
                      id: "random",
                      icon: Shuffle,
                      desc: "Vyzkoušej si test nanečisto. Pokaždé trochu jinak.",
                      tag: "Vlastní počet",
                      tone: "purple",
                    },
                  ] as const
                ).map((m) => (
                  <button
                    className={`mode-card ${m.tone}`}
                    key={m.id}
                    onClick={() => openConfig(m.id)}
                  >
                    <div className="mode-top">
                      <span className="icon-box">
                        <m.icon size={23} />
                      </span>
                      <span className="badge">{m.tag}</span>
                    </div>
                    <h3>{practiceTitles[m.id]}</h3>
                    <p>{m.desc}</p>
                    <span className="mode-link">
                      {m.id === "group"
                        ? "Vybrat otázky"
                        : m.id === "problems"
                          ? "Zopakovat si"
                          : m.id === "random"
                            ? "Nastavit test"
                            : "Začít procvičovat"}{" "}
                      <ArrowRight size={17} />
                    </span>
                  </button>
                ))}
              </section>
              <section className="bottom-grid">
                <div className="panel">
                  <div className="panel-heading">
                    <h3>Malé skupiny, velký pokrok</h3>
                    <button
                      className="text-button"
                      onClick={() => openConfig("group")}
                    >
                      Všechny skupiny <ArrowRight size={15} />
                    </button>
                  </div>
                  <div className="group-list">
                    {groups.map(([a, b]) => {
                      const s = stats(
                        store.answers.filter((x) => {
                          const n = questionNumber(x.questionId);
                          return n >= a && n <= b;
                        }),
                      );
                      return (
                        <button
                          className="group-row"
                          key={a}
                          onClick={() => openConfig("group", [a, b])}
                        >
                          <span className="group-number">
                            {String(
                              groups.findIndex((g) => g[0] === a) + 1,
                            ).padStart(2, "0")}
                          </span>
                          <span>
                            <strong>
                              Otázky {a}–{b}
                            </strong>
                            <small>{b - a + 1} otázek</small>
                          </span>
                          <div className="mini-progress">
                            <i style={{ width: `${s.rate ?? 0}%` }} />
                          </div>
                          <span>{fmt(s.rate)}</span>
                          <ArrowRight size={16} />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="tip-panel">
                  <span className="icon-box">
                    <Zap size={22} />
                  </span>
                  <span className="eyebrow">UČ SE CHYTŘEJI</span>
                  <h3>
                    Chyba je začátek
                    <br />
                    dobré odpovědi.
                  </h3>
                  <p>
                    Otázky, ve kterých chybuješ, se vracejí dřív. U těch
                    zvládnutých se interval postupně prodlužuje.
                  </p>
                  <span className="tip-foot">
                    <Clock size={16} /> Krátce a pravidelně funguje nejlépe.
                  </span>
                </div>
              </section>
              <div className="source-note">
                <ShieldCheck size={18} />
                <span>
                  U všech 62 otázek KT se boduje první možnost z původního
                  seznamu. U nejednoznačných otázek najdeš odborné výhrady v
                  rozboru.
                </span>
                <button
                  className="text-button"
                  onClick={() => {
                    setPage("study");
                    setFilter("review");
                  }}
                >
                  Prohlédnout <ArrowRight size={14} />
                </button>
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
                  <div
                    className="timer"
                    role="timer"
                    aria-label="Zbývající čas"
                  >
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
                  {!isFinal && renderStatus(q)}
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
                        disabled={!!selected && !isFinal}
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
                            : "Tentokrát to nevyšlo"}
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
                {isFinal ? (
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
              {isFinal ? (
                <nav className="exam-map" aria-label="Přechod na otázku">
                  {active.questions.map((question, index) => {
                    const answered = active.answers.some(
                      (a) => a.questionId === question.id,
                    );
                    return (
                      <button
                        key={question.id}
                        aria-label={`Otázka ${index + 1}, ${answered ? "zodpovězena" : "nezodpovězena"}`}
                        aria-current={
                          index === active.index ? "step" : undefined
                        }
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
                        : "Klíč slouží pro studium a není oficiálním klíčem vyučujícího."}
                </p>
              )}
            </div>
          )}
          {page === "result" && result && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">DALŠÍ KROK ZA TEBOU</div>
                  <h1 ref={heading} tabIndex={-1}>
                    Hotovo. Každý pokus posouvá.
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
                <button onClick={() => openConfig("problems")}>
                  Procvičit problémové otázky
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
                        {
                          question.options.find((o) => o.id === a.answerId)
                            ?.text
                        }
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
              <div className="page-heading">
                <div>
                  <div className="eyebrow">ZNALOSTI NA JEDNOM MÍSTĚ</div>
                  <h1 ref={heading} tabIndex={-1}>
                    Přehled otázek
                  </h1>
                  <p>
                    62 otázek KT, {finalQuestions.length} autorských otázek ZT a{" "}
                    {supplementQuestions.length} otázek v doplňkové sadě.
                  </p>
                </div>
                <button onClick={() => setShowKey(!showKey)}>
                  <BookOpen size={17} />
                  {showKey ? "Skrýt odpovědi" : "Ukázat odpovědi"}
                </button>
              </div>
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
                  <option value="kt">Původní sada KT</option>
                  <option value="zt">Nové otázky pro ZT</option>
                  <option value="supplement">Doplňková sada</option>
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
                Zobrazeno {visible.length} z {questions.length} otázek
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
                    {!isKt(question) && (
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
                  <div className="eyebrow">TVŮJ POKROK V ČÍSLECH</div>
                  <h1 ref={heading} tabIndex={-1}>
                    Moje výsledky
                  </h1>
                  <p>
                    Každý pokus se počítá. Úspěšnost vychází pouze z hodnocených
                    odpovědí podle použitého pracovního klíče. Předběžné
                    odpovědi nejsou oficiálně potvrzené. Starší výsledky si
                    zachovávají tehdejší klíč.
                  </p>
                </div>
              </div>
              <section className="stats-grid">
                <Stat
                  icon={<BookOpen />}
                  value={String(summary.total)}
                  label={`${summary.unique} unikátních otázek`}
                />
                <Stat
                  icon={<Target />}
                  value={fmt(summary.rate)}
                  label={`${summary.graded} hodnocených odpovědí`}
                />
                <Stat
                  icon={<Flag />}
                  value={String(problems.length)}
                  label="Problémových otázek"
                  tone="orange"
                />
                <Stat
                  icon={<ShieldCheck />}
                  value={String(masteredCount)}
                  label="Zvládnuto ve 3 různých dnech"
                />
              </section>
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
              <div className="bottom-grid">
                <div className="panel">
                  <h3>Úspěšnost podle skupin</h3>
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
                  <p className="muted">
                    {summary.ungraded} odpovědí bez klíče je uloženo bez
                    hodnocení.
                  </p>
                </div>
                <div className="panel">
                  <h3>Nejčastější chyby</h3>
                  {Object.values(store.progress)
                    .filter((p) => p.incorrect > 0)
                    .sort((a, b) => b.incorrect - a.incorrect)
                    .slice(0, 5)
                    .map((p) => (
                      <button
                        className="mistake"
                        key={p.questionId}
                        onClick={() => {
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
                  <div className="eyebrow">VŠECHNO POD KONTROLOU</div>
                  <h1 ref={heading} tabIndex={-1}>
                    Nastavení
                  </h1>
                  <p>
                    Tvá data zůstávají v tomto prohlížeči. Zálohou je přeneseš
                    na jiné zařízení.
                  </p>
                </div>
              </div>
              <section className="panel settings-panel">
                <h2>Procvičování</h2>
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={store.settings.dark}
                    onChange={(e) =>
                      setStore((s) => ({
                        ...s,
                        settings: { ...s.settings, dark: e.target.checked },
                      }))
                    }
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
                  Vynechat otázky k ověření (needs_review)
                </label>
                <p className="muted">
                  Předběžné odpovědi se hodnotí podle pracovního klíče v JSONu.
                  Otázky needs_review se nehodnotí. Možnosti se promíchávají
                  vždy.
                </p>
              </section>
              <section className="panel settings-panel">
                <h2>Zálohy a databáze</h2>
                <div className="actions">
                  <button
                    onClick={() => download("mpc-bez-postup.json", store)}
                  >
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
                  U autorských otázek můžeš upravit klíč pro vlastní
                  procvičování v tomto prohlížeči. Klíč KT je jednotný.
                </p>
                <p>
                  Po chybě se otázka vrátí za 10 minut. Po správných odpovědích
                  se interval prodlužuje na 1, 3, 7, 14 a 30 dní. Zvládnutí
                  vyžaduje alespoň tři správné odpovědi za sebou ve třech
                  různých dnech. Ruční označení obtížnosti má přednost.
                </p>
              </section>
              <section className="panel settings-panel">
                <h2>Začít znovu</h2>
                <p>
                  Reset vymaže statistiky, historii, obtížné otázky a
                  rozpracovaný test. Lokální klíč a nastavení zachová.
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
          <footer>
            <span>
              MPC-BEZ <span className="muted">· Učení, které má smysl.</span>
            </span>
            <span>
              {questions.length} otázek <span className="footer-dot">·</span>{" "}
              Bez registrace <span className="footer-dot">·</span> Tvým tempem
            </span>
          </footer>
        </main>
      </div>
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
            aria-labelledby="config-title"
          >
            <button
              autoFocus
              className="modal-close"
              aria-label="Zavřít nastavení testu"
              onClick={() => setConfig(null)}
            >
              <X size={20} />
            </button>
            <h2 id="config-title">
              {timedConfig
                ? config === "final"
                  ? FINAL_TITLE
                  : ORIGINAL_FINAL_TITLE
                : practiceTitles[config]}
            </h2>
            {timedConfig && (
              <p>
                {FINAL_COUNT} otázek, {FINAL_MINUTES} minut a jedna správná
                odpověď na otázku. Odpovědi můžeš měnit až do odevzdání. Čas
                běží i po zavření stránky. Výsledek se zobrazí po odevzdání nebo
                vypršení času.
              </p>
            )}
            {timedConfig && (
              <p>
                Losuje se ze{" "}
                {config === "final" ? questions.length : lastNewNumber} otázek.
                Každá má stejnou šanci a v pokusu se objeví nejvýš jednou.
              </p>
            )}
            {config === "group" && (
              <>
                <div
                  className="group-banks"
                  role="group"
                  aria-label="Sada otázek"
                >
                  <button
                    className={newGroupBank ? "" : "selected"}
                    aria-pressed={!newGroupBank}
                    onClick={() => selectGroupBank(false)}
                  >
                    Původní otázky KT
                  </button>
                  <button
                    className={newGroupBank ? "selected" : ""}
                    aria-pressed={newGroupBank}
                    onClick={() => selectGroupBank(true)}
                  >
                    Nové otázky ZT
                  </button>
                </div>
                <div className="group-pills">
                  {(newGroupBank ? newGroups : groups).map(([a, b]) => (
                    <button
                      className={
                        from === a && to === b && !category ? "selected" : ""
                      }
                      key={`${a}-${b}`}
                      onClick={() => {
                        setFrom(a);
                        setTo(b);
                        setCategory("");
                      }}
                    >
                      {newGroupBank &&
                      a === firstNewNumber &&
                      b === lastNewNumber
                        ? "Celá sada"
                        : `${a}–${b}`}
                      <small>
                        {b - a + 1} otázek ·{" "}
                        {fmt(
                          stats(
                            store.answers.filter(
                              (x) =>
                                questionNumber(x.questionId) >= a &&
                                questionNumber(x.questionId) <= b,
                            ),
                          ).rate,
                        )}
                      </small>
                    </button>
                  ))}
                </div>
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
                    {(newGroupBank ? newQuestionCategories : ktCategories).map(
                      (c) => (
                        <option key={c}>{c}</option>
                      ),
                    )}
                  </select>
                </label>
              </>
            )}
            {config === "problems" && (
              <p>
                {problems.length} otázek k opakování: chybné, ručně označené
                nebo splatné podle rozvrhu opakování.
              </p>
            )}
            {config === "full" && (
              <p>
                Všech 62 otázek, promíchané odpovědi a automatické ukládání po
                každé odpovědi.
              </p>
            )}
            {config === "new" && (
              <label>
                Téma nových otázek
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="">
                    Všech {finalQuestions.length} nových otázek
                  </option>
                  {newQuestionCategories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            )}
            {config === "supplement" && (
              <p>
                Všech {supplementQuestions.length} otázek z doplňkové sady bez
                časového limitu.
              </p>
            )}
            {config === "random" && (
              <>
                <label>
                  Počet otázek
                  <select
                    value={count}
                    onChange={(e) => setCount(+e.target.value)}
                  >
                    {[10, 20, 30, 60, questions.length].map((n) => (
                      <option key={n} value={n}>
                        {n === questions.length ? "Všechny" : n}
                      </option>
                    ))}
                  </select>
                </label>
                <fieldset>
                  <legend>Tematické skupiny · prázdný výběr = všechny</legend>
                  {categories.map((c) => (
                    <label className="check-row" key={c}>
                      <input
                        type="checkbox"
                        checked={topics.includes(c)}
                        onChange={() =>
                          setTopics((t) =>
                            t.includes(c)
                              ? t.filter((x) => x !== c)
                              : [...t, c],
                          )
                        }
                      />
                      {c}
                    </label>
                  ))}
                </fieldset>
                <label>
                  Časový limit v minutách · 0 = bez limitu
                  <input
                    type="number"
                    min={0}
                    max={180}
                    value={minutes}
                    onChange={(e) =>
                      setMinutes(Math.max(0, Math.min(180, +e.target.value)))
                    }
                  />
                </label>
                <p className="muted">
                  Pokud filtry nabídnou méně otázek, test použije všechny
                  dostupné. Čas běží i při zavřené stránce.
                </p>
              </>
            )}
            {!timedConfig && (
              <>
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={immediate}
                    onChange={(e) => setImmediate(e.target.checked)}
                  />
                  Okamžité vyhodnocení po odpovědi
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
                  Náhodné pořadí{" "}
                  {config === "random" && "(v náhodném testu vždy)"}
                </label>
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
                  Vynechat otázky k ověření (needs_review)
                </label>
                <p className="muted">
                  Všech 62 původních otázek se hodnotí podle jednotného klíče
                  KT. Vlastní otázky označené k ověření se nehodnotí.
                </p>
              </>
            )}
            {notice && (
              <p role="alert" className="alert">
                {notice}
              </p>
            )}
            <button
              className="primary wide"
              disabled={
                config === "group" &&
                !category &&
                (from < groupMin ||
                  to > groupMax ||
                  from > to ||
                  !Number.isInteger(from) ||
                  !Number.isInteger(to))
              }
              onClick={start}
            >
              <Play size={17} />
              {timedConfig
                ? "Zahájit test"
                : config === "random" && !immediate
                  ? "Spustit simulaci"
                  : "Spustit procvičování"}
            </button>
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
  const isFinal = result.mode === "final";
  return (
    <>
      <p className="muted">
        {isFinal
          ? `Tréninkový cíl je ${FINAL_TARGET} z ${FINAL_COUNT} bodů. Za správnou odpověď je jeden bod, za chybnou nebo vynechanou nula.`
          : "Výsledek vychází z klíče uloženého při zahájení testu. Předběžné odpovědi nejsou oficiálně potvrzené. Otázky k ověření se nehodnotí."}
      </p>
      <div className="stats-grid">
        <Stat
          icon={<Target />}
          value={
            isFinal ? `${s.correct} / ${result.questions.length}` : fmt(s.rate)
          }
          label={isFinal ? "Bodů v simulaci" : "Úspěšnost dle použitého klíče"}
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
          label={isFinal ? "Nezodpovězeno" : "Nehodnoceno / nezodpovězeno"}
        />
      </div>
    </>
  );
}
