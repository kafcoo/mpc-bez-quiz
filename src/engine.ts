import raw from "./data/MPC-BEZ_otazky_klic.json";
import legacy from "./data/questions.json";
import { finalBank } from "./data/final-bank";
import { supplementBank } from "./data/supplement-bank";
import moodleBank from "./data/moodle-2026-12-01.json";
import moodleAdditionalBank from "./data/moodle-2026-12-01-doplneni.json";
export type Status =
  "verified" | "provisional" | "provisional_ambiguous" | "needs_review";
export interface Question {
  id: string;
  originalNumber: number;
  question: string;
  options: { id: string; text: string }[];
  correctAnswerId: string | null;
  explanation: string;
  category: string;
  answerStatus: Status;
  answerNote: string;
  keyRevision?: string;
  sourceSupportedAnswerId?: string | null;
  reviewVerdict?: "supported" | "conditional" | "disputed" | "unresolved";
  keySource?: "json" | "legacy" | "moodle";
  note?: string;
  expectedTestAnswerId?: string | null;
  reviewedAt?: string;
  sources?: { title: string; url: string }[];
}
// The supplied JSON is authoritative for text, IDs, key and status. The old
// catalog contributes only topic labels, and supports migration of saved data.
const KT_KEY_REVISION = raw.keyRevision;
// Keep the existing revision of the authored bank when only the KT key changes.
const FINAL_KEY_REVISION = "2026-11-10";
export const ktQuestions: Question[] = raw.questions.map((q) => ({
  ...q,
  answerStatus: q.answerStatus as Status,
  reviewVerdict: q.reviewVerdict as Question["reviewVerdict"],
  keyRevision: KT_KEY_REVISION,
  explanation: q.answerNote,
  category: legacy.find((old) => old.originalNumber === q.originalNumber)!
    .category,
  keySource: "json",
  sources: q.sources.map((url) => ({
    title: `Zdroj: ${new URL(url).hostname}`,
    url,
  })),
}));
const authoredQuestions = (
  bank: typeof finalBank,
  start: number,
  reviewedAt: string,
  keyRevision: string,
): Question[] =>
  bank.map((q, i) => ({
    id: q.id,
    originalNumber: start + i,
    question: q.question,
    category: q.category,
    options: q.options.map((text, index) => ({ id: String(index + 1), text })),
    correctAnswerId: "1",
    answerStatus: "verified",
    reviewedAt,
    keyRevision,
    explanation: q.explanation,
    answerNote: q.explanation,
    sources: q.sources,
  }));
export const finalQuestions = authoredQuestions(
  finalBank,
  ktQuestions.length + 1,
  "2026-11-29",
  FINAL_KEY_REVISION,
);
export const supplementQuestions = authoredQuestions(
  supplementBank,
  ktQuestions.length + finalQuestions.length + 1,
  "2026-11-30",
  "2026-11-30",
);
const moodleSets = [
  {
    id: "moodle-2026-12-01",
    label: "Test VUT z 1. 12. 2026",
    date: "2026-12-01",
    bank: moodleBank,
  },
  {
    id: "moodle-2026-12-01-doplneni",
    label: "Test VUT z 1. 12. 2026 · další otázky",
    date: "2026-12-01",
    bank: moodleAdditionalBank,
  },
];
let nextNumber =
  ktQuestions.length + finalQuestions.length + supplementQuestions.length + 1;
const importedSets = moodleSets.map(({ id, label, date, bank }) => ({
  id,
  label,
  questions: bank.map(({ options, ...q }): Question => ({
    ...q,
    originalNumber: nextNumber++,
    options: options.map((text, index) => ({ id: String(index + 1), text })),
    category: label,
    answerStatus: "verified",
    keyRevision: date,
    keySource: "moodle",
    explanation: "Klíč přebraný z vyhodnocení pokusu v Moodle.",
    answerNote: "Klíč přebraný z vyhodnocení pokusu v Moodle.",
  })),
}));
interface QuestionSet {
  id: string;
  label: string;
  questions: Question[];
  legacyLabels?: string[];
}
export const mainQuestionSets: QuestionSet[] = [
  {
    id: "kt",
    label: "Původní otázky kontrolního testu",
    legacyLabels: ["Stará sada · otázky KT"],
    questions: ktQuestions,
  },
  ...importedSets,
];
export const extraQuestionSet: QuestionSet = {
  id: "extra",
  label: "Otázky navíc",
  legacyLabels: ["Nová sada ZT", "Autorské otázky k zápočtu", "Doplňková sada"],
  questions: [...finalQuestions, ...supplementQuestions],
};
export const questionSets = [...mainQuestionSets, extraQuestionSet];
export const mainZtQuestions = mainQuestionSets.flatMap((set) => set.questions);
// Keep the original numbering and ordering for backups and past attempts.
export const questions = [
  ...mainZtQuestions,
  ...extraQuestionSet.questions,
].sort((a, b) => a.originalNumber - b.originalNumber);
const questionsById = new Map(questions.map((q) => [q.id, q]));
export const isKt = (q: Question) => q.id.startsWith("bez-");
export const isCurrentKtKey = (q: Question) =>
  isKt(q) && q.keyRevision === KT_KEY_REVISION;
export const currentKeyRevision = (q: Question) =>
  questionsById.get(q.id)?.keyRevision;
export const CONTROL_COUNT = 40;
export const CONTROL_TITLE = "Simulace kontrolního testu";
export const FINAL_COUNT = 60;
export const FINAL_EXTRA_COUNT = 12;
export const FINAL_MINUTES = 60;
export const FINAL_TARGET = 48;
export const FINAL_TITLE = "Simulace zápočtového testu";
export const questionNumber = (id: string) =>
  questionsById.get(id)?.originalNumber ?? 0;
export const categories = [...new Set(questions.map((q) => q.category))];
export interface Progress {
  questionId: string;
  attempts: number;
  correct: number;
  incorrect: number;
  consecutiveCorrect: number;
  lastAnsweredAt: string | null;
  nextReviewAt: string | null;
  manuallyFlagged: boolean;
  correctDays: string[];
}
export interface Answer {
  questionId: string;
  answerId: string;
  correct: boolean | null;
  at: string;
  sessionId: string;
}
export interface Session {
  id: string;
  title: string;
  questions: Question[];
  index: number;
  answers: Answer[];
  immediate: boolean;
  startedAt: string;
  deadline: string | null;
  mode?: "final" | "control";
}
export interface Result extends Session {
  finishedAt: string;
}
export interface Store {
  version: 2;
  progress: Record<string, Progress>;
  answers: Answer[];
  history: Result[];
  active: Session | null;
  overrides: Record<string, Question>;
  settings: {
    dark: boolean;
    shuffle: boolean;
    excludeNeedsReview: boolean;
    section?: "kt" | "zt";
    includeExtraQuestions?: boolean;
  };
}
export const KEY = "mpc-bez-v1";
export function fresh(): Store {
  return {
    version: 2,
    progress: {},
    answers: [],
    history: [],
    active: null,
    overrides: {},
    settings: { dark: false, shuffle: true, excludeNeedsReview: false },
  };
}
export function shuffle<T>(items: T[], random = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function emptyProgress(id: string): Progress {
  return {
    questionId: id,
    attempts: 0,
    correct: 0,
    incorrect: 0,
    consecutiveCorrect: 0,
    lastAnsweredAt: null,
    nextReviewAt: null,
    manuallyFlagged: false,
    correctDays: [],
  };
}
export const REVIEW_CORRECT_MINUTES = 60;
export const REVIEW_INCORRECT_MINUTES = 10;

function scheduledReview(at: string, correct: boolean) {
  const minutes = correct ? REVIEW_CORRECT_MINUTES : REVIEW_INCORRECT_MINUTES;
  return new Date(Date.parse(at) + minutes * 60_000).toISOString();
}

export function isDueForReview(p: Progress | undefined, now = Date.now()) {
  return (
    !!p &&
    (p.manuallyFlagged ||
      (p.nextReviewAt !== null && Date.parse(p.nextReviewAt) <= now))
  );
}

export function isProblem(p: Progress | undefined, now = Date.now()) {
  return (
    !!p &&
    (isDueForReview(p, now) ||
      (p.incorrect > 0 && p.consecutiveCorrect < 3) ||
      (p.attempts >= 3 && p.correct / p.attempts < 0.7))
  );
}
export function mastered(p: Progress | undefined) {
  return (
    !!p &&
    !p.manuallyFlagged &&
    p.consecutiveCorrect >= 3 &&
    p.correctDays.length >= 3
  );
}
export function updateProgress(p: Progress, a: Answer): Progress {
  if (a.correct === null) return p;
  const consecutive = a.correct ? p.consecutiveCorrect + 1 : 0;
  const days = a.correct
    ? [...new Set([...p.correctDays, a.at.slice(0, 10)])]
    : [];
  return {
    ...p,
    attempts: p.attempts + 1,
    correct: p.correct + Number(a.correct),
    incorrect: p.incorrect + Number(!a.correct),
    consecutiveCorrect: consecutive,
    lastAnsweredAt: a.at,
    nextReviewAt: scheduledReview(a.at, a.correct),
    correctDays: days,
  };
}
export function createSession(
  pool: Question[],
  title: string,
  randomOrder: boolean,
  immediate: boolean,
  minutes = 0,
  count = pool.length,
): Session {
  const startedAt = Date.now();
  return {
    id: crypto.randomUUID(),
    title,
    questions: (randomOrder ? shuffle(pool) : pool)
      .slice(0, count)
      .map((q) => ({
        ...q,
        options: shuffle(q.options),
      })),
    index: 0,
    answers: [],
    immediate,
    startedAt: new Date(startedAt).toISOString(),
    deadline: minutes
      ? new Date(startedAt + minutes * 60000).toISOString()
      : null,
  };
}
export function createControlSession(): Session {
  return {
    ...createSession(ktQuestions, CONTROL_TITLE, true, false, 0, CONTROL_COUNT),
    mode: "control",
  };
}

export function createFinalSession(includeExtraQuestions = false): Session {
  const pool = includeExtraQuestions
    ? [
        ...shuffle(mainZtQuestions).slice(0, FINAL_COUNT - FINAL_EXTRA_COUNT),
        ...shuffle(extraQuestionSet.questions).slice(0, FINAL_EXTRA_COUNT),
      ]
    : mainZtQuestions;
  return {
    ...createSession(
      pool,
      FINAL_TITLE,
      true,
      false,
      FINAL_MINUTES,
      FINAL_COUNT,
    ),
    mode: "final",
  };
}

export function answer(
  store: Store,
  answerId: string,
  now = new Date().toISOString(),
): Store {
  const s = store.active;
  if (!s) return store;
  const q = s.questions[s.index];
  if (
    !q ||
    (s.deadline && Date.parse(s.deadline) <= Date.parse(now)) ||
    (!s.mode && s.answers.some((a) => a.questionId === q.id)) ||
    !q.options.some((o) => o.id === answerId)
  )
    return store;
  const a: Answer = {
    questionId: q.id,
    answerId,
    correct:
      s.mode || q.answerStatus === "needs_review" || q.correctAnswerId === null
        ? null
        : answerId === q.correctAnswerId,
    at: now,
    sessionId: s.id,
  };
  if (s.mode) {
    return {
      ...store,
      active: {
        ...s,
        answers: [...s.answers.filter((saved) => saved.questionId !== q.id), a],
      },
    };
  }
  return {
    ...store,
    active: { ...s, answers: [...s.answers, a] },
    answers: [...store.answers, a],
    progress: {
      ...store.progress,
      [q.id]: updateProgress(store.progress[q.id] ?? emptyProgress(q.id), a),
    },
  };
}
export function finish(store: Store): Store {
  const session = store.active;
  if (!session) return store;
  const finishedAt = new Date().toISOString();
  let updatedStore = store;
  let answers = session.answers;
  if (session.mode) {
    const key = new Map(
      session.questions.map((q) => [q.id, q.correctAnswerId]),
    );
    answers = session.answers.map((a) => ({
      ...a,
      correct: a.answerId === key.get(a.questionId),
    }));
    const progress = { ...store.progress };
    for (const a of answers)
      progress[a.questionId] = updateProgress(
        progress[a.questionId] ?? emptyProgress(a.questionId),
        a,
      );
    updatedStore = {
      ...store,
      answers: [...store.answers, ...answers],
      progress,
    };
  }
  return {
    ...updatedStore,
    active: null,
    history: [{ ...session, answers, finishedAt }, ...store.history],
  };
}
export function stats(answers: Answer[]) {
  const graded = answers.filter((a) => a.correct !== null);
  return {
    total: answers.length,
    unique: new Set(answers.map((a) => a.questionId)).size,
    graded: graded.length,
    correct: graded.filter((a) => a.correct).length,
    incorrect: graded.filter((a) => !a.correct).length,
    ungraded: answers.length - graded.length,
    rate: graded.length
      ? Math.round(
          (graded.filter((a) => a.correct).length / graded.length) * 100,
        )
      : null,
  };
}
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown): v is string =>
  typeof v === "string" && v.length <= 20000;
const date = (v: unknown) =>
  typeof v === "string" && Number.isFinite(Date.parse(v));
const nullableDate = (v: unknown) => v === null || date(v);
const num = (v: unknown) => Number.isInteger(v) && Number(v) >= 0;
const known = (v: unknown) => typeof v === "string" && questionsById.has(v);
export function validQuestion(v: unknown): v is Question {
  if (
    !object(v) ||
    !known(v.id) ||
    !str(v.question) ||
    !str(v.explanation) ||
    !str(v.category) ||
    !str(v.answerNote) ||
    ![
      "verified",
      "provisional",
      "provisional_ambiguous",
      "needs_review",
    ].includes(String(v.answerStatus))
  )
    return false;
  const original = questionsById.get(String(v.id))!;
  return (
    v.originalNumber === original.originalNumber &&
    v.question === original.question &&
    Array.isArray(v.options) &&
    v.options.length === 3 &&
    new Set(v.options.map((o) => o.id)).size === 3 &&
    v.options.every(
      (o) =>
        object(o) &&
        original.options.some((x) => x.id === o.id && x.text === o.text),
    ) &&
    (v.correctAnswerId === null ||
      v.options.some((o) => o.id === v.correctAnswerId)) &&
    (v.answerStatus !== "verified" || v.correctAnswerId !== null) &&
    (v.keyRevision === undefined || date(v.keyRevision)) &&
    (v.reviewVerdict === undefined ||
      ["supported", "conditional", "disputed", "unresolved"].includes(
        String(v.reviewVerdict),
      )) &&
    (v.sourceSupportedAnswerId === undefined ||
      v.sourceSupportedAnswerId === null ||
      v.options.some((o) => o.id === v.sourceSupportedAnswerId)) &&
    (v.note === undefined || str(v.note)) &&
    (v.expectedTestAnswerId === undefined ||
      v.expectedTestAnswerId === null ||
      v.options.some((o) => o.id === v.expectedTestAnswerId)) &&
    (v.reviewedAt === undefined || date(v.reviewedAt)) &&
    (v.sources === undefined ||
      (Array.isArray(v.sources) &&
        v.sources.length <= 10 &&
        v.sources.every(
          (s) =>
            object(s) &&
            str(s.title) &&
            typeof s.url === "string" &&
            /^https:\/\/[^\s]+$/.test(s.url),
        )))
  );
}
function validAnswer(v: unknown): v is Answer {
  return (
    object(v) &&
    known(v.questionId) &&
    !!questionsById
      .get(String(v.questionId))
      ?.options.some((o) => o.id === v.answerId) &&
    (v.correct === null || typeof v.correct === "boolean") &&
    date(v.at) &&
    str(v.sessionId)
  );
}
function validSession(v: unknown, active = false): v is Session {
  if (
    !object(v) ||
    !str(v.id) ||
    !str(v.title) ||
    !Array.isArray(v.questions) ||
    !v.questions.length ||
    v.questions.length > questions.length ||
    !v.questions.every(validQuestion) ||
    new Set(v.questions.map((q) => q.id)).size !== v.questions.length ||
    !num(v.index) ||
    Number(v.index) >= v.questions.length ||
    !Array.isArray(v.answers) ||
    !v.answers.every(validAnswer) ||
    new Set(v.answers.map((a) => a.questionId)).size !== v.answers.length ||
    !date(v.startedAt) ||
    !nullableDate(v.deadline) ||
    typeof v.immediate !== "boolean" ||
    (v.mode !== undefined &&
      (v.immediate ||
        !(v.mode === "final"
          ? v.questions.length === FINAL_COUNT && v.deadline
          : v.mode === "control" &&
            v.questions.length === CONTROL_COUNT &&
            v.deadline === null &&
            v.questions.every((q: Question) => isKt(q))) ||
        !v.questions.every(
          (q: Question) =>
            q.answerStatus !== "needs_review" && q.correctAnswerId !== null,
        )))
  )
    return false;
  const sessionQuestions = v.questions;
  return v.answers.every(
    (a) =>
      a.sessionId === v.id &&
      sessionQuestions.some(
        (q: Question) =>
          q.id === a.questionId &&
          ((active && v.mode) ||
          q.answerStatus === "needs_review" ||
          q.correctAnswerId === null
            ? a.correct === null
            : a.correct === (q.correctAnswerId === a.answerId)),
      ),
  );
}
// Migrate IDs without recalculating historical answers or statistics. Text is
// identical in both catalogs; session snapshots retain the key used at the time.
function migrate(value: unknown): unknown {
  if (!object(value) || value.version !== 1) return value;
  const id = (old: unknown): string => {
    const q = legacy.find((q) => q.id === old);
    if (!q) throw Error("Neznámá otázka v původní záloze.");
    return questions[q.originalNumber - 1].id;
  };
  const option = (old: unknown) =>
    old === null
      ? null
      : (({ a: "1", b: "2", c: "3" } as Record<string, string>)[String(old)] ??
        old);
  const migrateAnswer = (a: unknown) => {
    if (!object(a)) throw Error("Neplatná původní odpověď.");
    return { ...a, questionId: id(a.questionId), answerId: option(a.answerId) };
  };
  const migrateQuestion = (q: unknown) => {
    if (!object(q) || !Array.isArray(q.options))
      throw Error("Neplatná původní otázka.");
    const nextId = id(q.id);
    return {
      ...q,
      id: nextId,
      options: q.options.map((o) =>
        object(o) ? { ...o, id: option(o.id) } : o,
      ),
      correctAnswerId: option(q.correctAnswerId),
      expectedTestAnswerId:
        q.expectedTestAnswerId === undefined
          ? undefined
          : option(q.expectedTestAnswerId),
      answerStatus: q.verificationStatus,
      answerNote: str(q.explanation) ? q.explanation : "",
      keySource: "legacy",
    };
  };
  const migrateSession = (s: unknown) => {
    if (!object(s) || !Array.isArray(s.questions) || !Array.isArray(s.answers))
      throw Error("Neplatný původní test.");
    return {
      ...s,
      questions: s.questions.map(migrateQuestion),
      answers: s.answers.map(migrateAnswer),
    };
  };
  if (
    !object(value.progress) ||
    !object(value.overrides) ||
    !object(value.settings) ||
    !Array.isArray(value.answers) ||
    !Array.isArray(value.history)
  )
    return value;
  return {
    ...value,
    version: 2,
    progress: Object.fromEntries(
      Object.entries(value.progress).map(([key, p]) => [
        id(key),
        object(p) ? { ...p, questionId: id(p.questionId) } : p,
      ]),
    ),
    overrides: Object.fromEntries(
      Object.entries(value.overrides).map(([key, q]) => [
        id(key),
        migrateQuestion(q),
      ]),
    ),
    answers: value.answers.map(migrateAnswer),
    history: value.history.map(migrateSession),
    active: value.active === null ? null : migrateSession(value.active),
    settings: {
      ...value.settings,
      excludeNeedsReview: value.settings.excludeUnverified,
    },
  };
}
export function parseStore(text: string): Store {
  const v: unknown = migrate(JSON.parse(text));
  if (
    !object(v) ||
    v.version !== 2 ||
    !object(v.progress) ||
    !object(v.overrides) ||
    !Array.isArray(v.answers) ||
    !v.answers.every(validAnswer) ||
    !Array.isArray(v.history) ||
    !v.history.every(
      (h) => object(h) && date(h.finishedAt) && validSession(h),
    ) ||
    (v.active !== null && !validSession(v.active, true)) ||
    !object(v.settings)
  )
    throw Error("Neplatná struktura nebo verze zálohy.");
  const settings = v.settings;
  if (
    !["dark", "shuffle", "excludeNeedsReview"].every(
      (k) => typeof settings[k] === "boolean",
    ) ||
    (settings.section !== undefined &&
      settings.section !== "kt" &&
      settings.section !== "zt") ||
    (settings.includeExtraQuestions !== undefined &&
      typeof settings.includeExtraQuestions !== "boolean")
  )
    throw Error("Neplatné nastavení zálohy.");
  for (const [id, p] of Object.entries(v.progress)) {
    if (
      !known(id) ||
      !object(p) ||
      p.questionId !== id ||
      ![p.attempts, p.correct, p.incorrect, p.consecutiveCorrect].every(num) ||
      p.attempts !== Number(p.correct) + Number(p.incorrect) ||
      Number(p.consecutiveCorrect) > Number(p.correct) ||
      !nullableDate(p.lastAnsweredAt) ||
      !nullableDate(p.nextReviewAt) ||
      typeof p.manuallyFlagged !== "boolean" ||
      !Array.isArray(p.correctDays) ||
      !p.correctDays.every(date)
    )
      throw Error("Neplatný postup otázky.");
    // Older backups stored longer intervals. Keep the answer time and update the schedule.
    if (typeof p.lastAnsweredAt === "string" && p.nextReviewAt)
      p.nextReviewAt = scheduledReview(
        p.lastAnsweredAt,
        Number(p.consecutiveCorrect) > 0,
      );
  }
  for (const [id, q] of Object.entries(v.overrides))
    if (!validQuestion(q) || q.id !== id) throw Error("Neplatná úprava klíče.");
  return v as unknown as Store;
}
export function save(
  store: Store,
  storage: Pick<Storage, "setItem"> = localStorage,
) {
  storage.setItem(KEY, JSON.stringify(store));
}
export function load(storage: Pick<Storage, "getItem"> = localStorage): Store {
  const text = storage.getItem(KEY);
  return text ? parseStore(text) : fresh();
}
