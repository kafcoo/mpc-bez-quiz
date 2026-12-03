import audit from "./data/review-2026-11-10.json";
import source from "./data/MPC-BEZ_otazky_klic.json";
import legacy from "./data/questions.json";
import { describe, it, expect, vi } from "vitest";
import {
  ktQuestions as questions,
  questions as allQuestions,
  finalQuestions,
  supplementQuestions,
  createFinalSession,
  shuffle,
  fresh,
  createSession,
  answer,
  finish,
  stats,
  isDueForReview,
  isProblem,
  mastered,
  emptyProgress,
  updateProgress,
  parseStore,
  save,
  load,
  type Answer,
} from "./engine";
describe("původní databáze", () => {
  it("má 62 úplných otázek s unikátními a platnými ID", () => {
    expect(questions).toHaveLength(62);
    expect(new Set(questions.map((q) => q.id)).size).toBe(62);
    questions.forEach((q, i) => {
      expect(q.originalNumber).toBe(i + 1);
      expect(q.options).toHaveLength(3);
      expect(new Set(q.options.map((o) => o.id)).size).toBe(3);
      expect(q.question.length).toBeGreaterThan(10);
      expect(q.explanation.length).toBeGreaterThan(20);
      if (q.correctAnswerId)
        expect(q.options.some((o) => o.id === q.correctAnswerId)).toBe(true);
    });
  });
  it("zachovává zalomené třetí odpovědi a oddělené otázky", () => {
    expect(questions[9].options[2].text).toContain(
      "osobou schopnou vyhodnotit možná rizika",
    );
    expect(questions[10].question).toBe(
      "Jmenovité napětí trojfázové rozvodné sítě nn v ČR je",
    );
    expect(questions[17].options[2].text).toContain("bezpečnost a zdraví osob");
    expect(questions[32].question).toBe("Práce podle pokynů je práce");
    expect(questions[38].question.startsWith("První číslice")).toBe(true);
  });
  it("jako správnou používá u všech 62 otázek první původní možnost", () => {
    for (const q of questions) {
      expect(q.correctAnswerId).toBe(q.options[0].id);
      expect(q.answerStatus).not.toBe("needs_review");
    }
    expect(questions.filter((q) => q.answerStatus === "verified")).toHaveLength(
      46,
    );
  });
});
describe("testy a hodnocení", () => {
  it("promíchá kopii a zachová ID správné odpovědi", () => {
    const source = questions[10].options;
    const mixed = shuffle(source, () => 0);
    expect(mixed.map((o) => o.id)).not.toEqual(source.map((o) => o.id));
    expect(source[0].id).toBe("1");
    let s = fresh();
    s.active = createSession([questions[10]], "test", true, true);
    s = answer(s, "1");
    expect(s.active?.answers[0].correct).toBe(true);
  });
  it("dvojklik nezapočítá odpověď podruhé", () => {
    let s = fresh();
    s.active = createSession([questions[0]], "test", false, true);
    s = answer(s, "1");
    const duplicate = answer(s, "2");
    expect(duplicate).toBe(s);
    expect(s.progress["bez-01"].attempts).toBe(1);
    expect(s.answers).toHaveLength(1);
  });
  it("přechází po otázkách a dokončí jen jednou", () => {
    let s = fresh();
    s.active = createSession(questions.slice(0, 2), "test", false, false);
    s = answer(s, "1");
    s.active!.index = 1;
    s = answer(s, "2");
    s = finish(s);
    expect(s.active).toBeNull();
    expect(s.history).toHaveLength(1);
    expect(s.history[0].answers).toHaveLength(2);
    expect(finish(s)).toBe(s);
  });
  it("neznámý klíč nevytváří chybu ani interval", () => {
    let s = fresh();
    s.active = createSession(
      [{ ...questions[6], correctAnswerId: null }],
      "test",
      false,
      true,
    );
    s = answer(s, "1");
    expect(s.answers[0].correct).toBeNull();
    expect(s.progress["bez-07"].attempts).toBe(0);
    expect(s.progress["bez-07"].nextReviewAt).toBeNull();
    expect(stats(s.answers).rate).toBeNull();
  });
  it("odlišuje opakované odpovědi od unikátních otázek", () => {
    let s = fresh();
    for (let i = 0; i < 3; i++) {
      s.active = createSession([questions[0]], "test", false, true);
      s = answer(s, i === 2 ? "2" : "1");
      s = finish(s);
    }
    expect(stats(s.answers)).toMatchObject({
      total: 3,
      unique: 1,
      correct: 2,
      incorrect: 1,
      rate: 67,
    });
  });
  it("probíhající test si uchová klíč po editaci databáze", () => {
    let s = fresh();
    s.active = createSession([questions[0]], "test", false, true);
    s.overrides["bez-01"] = { ...questions[0], correctAnswerId: "2" };
    s = answer(s, "1");
    expect(s.active?.answers[0].correct).toBe(true);
  });
});
describe("plánované opakování", () => {
  const a = (correct: boolean, at: string): Answer => ({
    questionId: "bez-01",
    answerId: "1",
    correct,
    at,
    sessionId: "s",
  });
  it("po chybě zařadí otázku do problémových a zkrátí interval", () => {
    const p = updateProgress(
      emptyProgress("bez-01"),
      a(false, "2026-01-01T12:00:00Z"),
    );
    expect(isProblem(p, Date.parse("2026-01-01T12:00:00Z"))).toBe(true);
    expect(p.nextReviewAt).toBe("2026-01-01T12:10:00.000Z");
    expect(isDueForReview(p, Date.parse("2026-01-01T12:09:59Z"))).toBe(false);
    expect(isDueForReview(p, Date.parse("2026-01-01T12:10:00Z"))).toBe(true);
    expect(
      isDueForReview(
        { ...p, manuallyFlagged: true },
        Date.parse("2026-01-01T12:00:00Z"),
      ),
    ).toBe(true);
  });
  it("opakované správné odpovědi drží hodinový interval, zvládnutí vyžaduje tři dny", () => {
    let p = emptyProgress("bez-01");
    for (let i = 0; i < 3; i++)
      p = updateProgress(p, a(true, "2026-01-01T12:00:00Z"));
    expect(mastered(p)).toBe(false);
    p = updateProgress(p, a(true, "2026-01-02T12:00:00Z"));
    p = updateProgress(p, a(true, "2026-01-03T12:00:00Z"));
    expect(mastered(p)).toBe(true);
    expect(p.nextReviewAt).toBe("2026-01-03T13:00:00.000Z");
    expect(mastered({ ...p, manuallyFlagged: true })).toBe(false);
    expect(isProblem({ ...p, manuallyFlagged: true })).toBe(true);
  });
  it("splatné otázky se vrací i po zvládnutí", () => {
    const p = updateProgress(
      emptyProgress("bez-01"),
      a(true, "2026-01-01T12:00:00Z"),
    );
    expect(isDueForReview(p, Date.parse("2026-01-01T12:59:59Z"))).toBe(false);
    expect(isDueForReview(p, Date.parse("2026-01-01T13:00:00Z"))).toBe(true);
  });
  it("přepočte starý vícedenní plán podle uložené odpovědi", () => {
    const store = fresh();
    const p = updateProgress(
      emptyProgress("bez-01"),
      a(true, "2026-01-01T12:00:00Z"),
    );
    store.progress[p.questionId] = {
      ...p,
      nextReviewAt: "2026-01-31T12:00:00.000Z",
    };
    const restored = parseStore(JSON.stringify(store));
    expect(restored.progress[p.questionId]).toEqual(p);
    expect(parseStore(JSON.stringify(restored))).toEqual(restored);
  });
});
describe("ukládání a zálohy", () => {
  it("obnoví pořadí, odpověď, nastavení, historii i časový limit", () => {
    let s = fresh();
    s.active = createSession(questions.slice(0, 5), "test", true, false, 10);
    s = answer(s, "2");
    s.settings.dark = true;
    let data = "";
    const storage = {
      setItem: (_k: string, v: string) => {
        data = v;
      },
      getItem: () => data,
    };
    save(s, storage);
    expect(load(storage)).toEqual(s);
    expect(parseStore(JSON.stringify(s))).toEqual(s);
  });
  it("propaguje nedostupné úložiště", () => {
    expect(() =>
      save(fresh(), {
        setItem: () => {
          throw Error("QuotaExceededError");
        },
      }),
    ).toThrow();
  });
  it.each([
    { version: 2 },
    { ...fresh(), settings: { dark: "false" } },
    { ...fresh(), answers: [{ questionId: "q999" }] },
    { ...fresh(), progress: { q1: { attempts: -1 } } },
    { ...fresh(), active: { questions: [] } },
    {
      ...fresh(),
      overrides: { "bez-01": { ...questions[0], correctAnswerId: "x" } },
    },
  ])("odmítne chybnou strukturu", (data) => {
    expect(() => parseStore(JSON.stringify(data))).toThrow();
  });
  it("import zachová lokálně upravený klíč", () => {
    const s = fresh();
    s.overrides["bez-01"] = {
      ...questions[0],
      correctAnswerId: "2",
      note: "Ověřeno vyučujícím",
    };
    expect(
      parseStore(JSON.stringify(s)).overrides["bez-01"].correctAnswerId,
    ).toBe("2");
  });
});

describe("JSON jako autoritativní databáze", () => {
  it("dokončí všech 62 otázek za 62 bodů volbou původních prvních možností", () => {
    let s = fresh();
    s.active = createSession(questions, "Kompletní test", true, false);
    const order = s.active.questions.map((q) => q.id);
    for (let index = 0; index < 62; index++) {
      s.active!.index = index;
      const q = s.active!.questions[index];
      s = answer(s, source.questions[q.originalNumber - 1].options[0].id);
    }
    s = finish(s);
    expect(stats(s.answers)).toMatchObject({
      total: 62,
      unique: 62,
      graded: 62,
      correct: 62,
      incorrect: 0,
      ungraded: 0,
      rate: 100,
    });
    expect(s.history[0].questions.map((q) => q.id)).toEqual(order);
    expect(parseStore(JSON.stringify(s))).toEqual(s);
  });
  it("přesně zachová všech 62 otázek, možnosti, ID, klíče i stavy", () => {
    for (const [i, q] of questions.entries()) {
      const original = source.questions[i];
      expect(q.id).toBe(original.id);
      expect(q.question).toBe(original.question);
      expect(q.options).toEqual(original.options);
      expect(q.correctAnswerId).toBe(original.correctAnswerId);
      expect(q.answerStatus).toBe(original.answerStatus);
      expect(q.answerNote).toBe(original.answerNote);
      expect(q.sources?.map((s) => s.url)).toEqual(original.sources);
    }
  });
  it("hodnotí všechny předběžné varianty podle dodaného ID", () => {
    for (const q of questions.filter((q) =>
      q.answerStatus.startsWith("provisional"),
    )) {
      let s = fresh();
      s.active = createSession([q], "test", false, true);
      s = answer(s, q.correctAnswerId!);
      expect(s.answers[0].correct).toBe(true);
      expect(s.progress[q.id].attempts).toBe(1);
      expect(parseStore(JSON.stringify(s))).toEqual(s);
    }
  });
  it("needs_review blokuje hodnocení i při neprázdném klíči", () => {
    let s = fresh();
    s.active = createSession(
      [{ ...questions[6], correctAnswerId: "1", answerStatus: "needs_review" }],
      "test",
      false,
      true,
    );
    s = answer(s, "1");
    expect(s.answers[0].correct).toBeNull();
    expect(s.progress[questions[6].id].attempts).toBe(0);
    expect(parseStore(JSON.stringify(s))).toEqual(s);
  });
  it.each(["1", "2", "3"])(
    "ID %s funguje na libovolné pozici po změně klíče",
    (key) => {
      for (let offset = 0; offset < 3; offset++) {
        let s = fresh();
        s.active = createSession(
          [{ ...questions[0], correctAnswerId: key }],
          "test",
          false,
          true,
        );
        const opts = questions[0].options;
        s.active.questions[0].options = [
          ...opts.slice(offset),
          ...opts.slice(0, offset),
        ];
        s = answer(s, key);
        expect(s.answers[0].correct).toBe(true);
        s = fresh();
        s.active = createSession(
          [{ ...questions[0], correctAnswerId: key }],
          "test",
          false,
          true,
        );
        s = answer(s, opts.find((o) => o.id !== key)!.id);
        expect(s.answers[0].correct).toBe(false);
      }
    },
  );
  it("odmítne nebezpečný odkaz ze zálohy", () => {
    const s = fresh();
    s.overrides[questions[0].id] = {
      ...questions[0],
      sources: [{ title: "Zdroj", url: "javascript:alert(1)" }],
    };
    expect(() => parseStore(JSON.stringify(s))).toThrow();
  });
});
describe("migrace předchozího postupu", () => {
  it("převede ID, uchová statistiky, historii, aktivní pořadí i lokální změny", () => {
    const at = "2026-11-01T12:00:00Z";
    const a = {
      questionId: "q1",
      answerId: "a",
      correct: true,
      at,
      sessionId: "old",
    };
    const active = {
      id: "old",
      title: "Starší test",
      questions: [
        {
          ...legacy[0],
          options: [
            legacy[0].options[2],
            legacy[0].options[0],
            legacy[0].options[1],
          ],
        },
      ],
      index: 0,
      answers: [a],
      immediate: true,
      startedAt: at,
      deadline: null,
    };
    const old = {
      version: 1,
      progress: {
        q1: {
          ...emptyProgress("q1"),
          attempts: 1,
          correct: 1,
          consecutiveCorrect: 1,
          lastAnsweredAt: at,
          correctDays: [at.slice(0, 10)],
        },
      },
      answers: [a],
      active,
      history: [{ ...active, finishedAt: at }],
      overrides: { q1: { ...legacy[0], correctAnswerId: "b" } },
      settings: { dark: true, shuffle: false, excludeUnverified: false },
    };
    const migrated = parseStore(JSON.stringify(old));
    expect(migrated.version).toBe(2);
    expect(migrated.progress["bez-01"].correct).toBe(1);
    expect(migrated.answers[0]).toMatchObject({
      questionId: "bez-01",
      answerId: "1",
      correct: true,
    });
    expect(migrated.history[0].questions[0].correctAnswerId).toBe("1");
    expect(migrated.active?.questions[0].options.map((o) => o.id)).toEqual([
      "3",
      "1",
      "2",
    ]);
    expect(migrated.overrides["bez-01"].correctAnswerId).toBe("2");
    expect(migrated.settings.dark).toBe(true);
    expect(parseStore(JSON.stringify(migrated))).toEqual(migrated);
  });
});

describe("revize 10. 11. 2026", () => {
  it("nemění původní texty ani jednu ze 186 možností", () => {
    for (const [i, q] of questions.entries()) {
      expect(q.question).toBe(legacy[i].question);
      expect(q.options.map((o) => o.text)).toEqual(
        legacy[i].options.map((o) => o.text),
      );
    }
  });
  it("má právě jednu dohledatelnou kontrolu pro každou otázku", () => {
    expect(audit.entries).toHaveLength(62);
    expect(new Set(audit.entries.map((e) => e.questionId)).size).toBe(62);
    for (const q of questions) {
      const e = audit.entries.find((e) => e.questionId === q.id)!;
      expect(q.reviewVerdict).toBe(e.verdict);
      expect(q.reviewedAt).toBe("2026-11-10");
      expect(q.sources?.length).toBeGreaterThan(0);
      for (const s of q.sources!)
        expect(new URL(s.url).protocol).toBe("https:");
    }
  });
  it.each([7, 20, 37, 41, 59, 60, 62])(
    "dříve nehodnocená otázka %s boduje jen původní první možnost",
    (number) => {
      const q = questions[number - 1];
      expect(q.answerStatus).toBe("provisional_ambiguous");
      for (const option of q.options) {
        const store = fresh();
        store.active = createSession([q], "Test KT", false, true);
        const scored = answer(store, option.id);
        expect(scored.answers[0].correct).toBe(option.id === q.options[0].id);
      }
    },
  );
  it("revize nepřepočítá dokončené ani rozpracované testy z minulé verze", () => {
    let s = fresh();
    const q = {
      ...questions[19],
      answerStatus: "needs_review" as const,
      correctAnswerId: "3",
      keyRevision: "2026-11-10",
      sourceSupportedAnswerId: undefined,
      reviewVerdict: undefined,
      reviewedAt: undefined,
    };
    s.active = createSession([q], "Původní test", false, true);
    s = answer(s, "1");
    const before = parseStore(JSON.stringify(s));
    expect(before.answers[0].correct).toBeNull();
    expect(before.active?.questions[0].correctAnswerId).toBe("3");
    s = finish(before);
    expect(
      parseStore(JSON.stringify(s)).history[0].answers[0].correct,
    ).toBeNull();
    s.active = createSession([questions[19]], "Nový test", false, true);
    s = answer(s, "3");
    expect(s.answers.at(-1)?.correct).toBe(false);
    expect(s.progress[questions[19].id].attempts).toBe(1);
  });
});

describe("simulace závěrečného testu", () => {
  it("losuje 60 otázek bez kvót a bez opakování včetně archivního pokusu Moodle", () => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0.999999);
    try {
      const first = createFinalSession();
      expect(first.questions.map((q) => q.id)).toEqual(
        questions.slice(0, 60).map((q) => q.id),
      );
      random.mockReturnValueOnce(0);
      const second = createFinalSession();
      const ids = second.questions.map((q) => q.id);
      expect(ids[0]).toBe(allQuestions.at(-1)!.id);
      expect(ids.slice(1)).toEqual(questions.slice(1, 60).map((q) => q.id));
      expect(new Set(ids).size).toBe(60);
      expect(Date.parse(second.deadline!) - Date.parse(second.startedAt)).toBe(
        3_600_000,
      );
      expect(
        second.questions.some(
          (q) => q.answerStatus === "provisional_ambiguous",
        ),
      ).toBe(true);
      const state = { ...fresh(), active: second };
      expect(parseStore(JSON.stringify(state))).toEqual(state);
    } finally {
      random.mockRestore();
    }
  });

  it("bez přepínače losuje jen z KT a VUT, se zapnutým přepínačem přidá 12 otázek navíc", () => {
    const isExtra = (q: { id: string }) => /^(zt|dop)-/.test(q.id);
    expect(createFinalSession().questions.some(isExtra)).toBe(false);
    const attempt = createFinalSession(true);
    expect(attempt.questions.filter(isExtra)).toHaveLength(12);
    expect(attempt.questions.filter((q) => !isExtra(q))).toHaveLength(48);
    expect(new Set(attempt.questions.map((q) => q.id)).size).toBe(60);
    const state = { ...fresh(), active: attempt };
    state.settings.includeExtraQuestions = false;
    expect(parseStore(JSON.stringify(state))).toEqual(state);
  });

  it("obnoví dříve uloženou simulaci z prvních dvou sad i její výsledek", () => {
    const attempt = {
      ...createSession(
        [...finalQuestions, ...questions],
        "Simulace ZT · sady KT a ZT",
        false,
        false,
        60,
        60,
      ),
      mode: "final" as const,
    };
    const state = { ...fresh(), active: attempt };
    const answered = answer(state, attempt.questions[0].correctAnswerId!);
    expect(parseStore(JSON.stringify(answered))).toEqual(answered);
    const finished = finish(answered);
    expect(parseStore(JSON.stringify(finished))).toEqual(finished);
    expect(finished.history[0].answers[0].correct).toBe(true);
  });

  it("obnoví rozpracovanou volbu, umožní ji změnit a boduje až při odevzdání", () => {
    const state = { ...fresh(), active: createFinalSession() };
    const current = state.active.questions[0];
    const wrong = current.options.find(
      (o) => o.id !== current.correctAnswerId,
    )!;
    const draft = answer(state, wrong.id);
    expect(draft.answers).toHaveLength(0);
    expect(draft.active?.answers[0].correct).toBeNull();
    const restored = parseStore(JSON.stringify(draft));
    const corrected = answer(restored, current.correctAnswerId!);
    expect(answer(corrected, wrong.id, state.active.deadline!)).toBe(corrected);
    const completed = finish(corrected);
    expect(completed.history[0].answers).toEqual(completed.answers);
    expect(completed.answers).toHaveLength(1);
    expect(completed.answers[0].correct).toBe(true);
    expect(completed.progress[current.id].correct).toBe(1);
    expect(parseStore(JSON.stringify(completed))).toEqual(completed);
  });
});

it("doplňková sada má 49 různých zadání s možnostmi a zdroji", () => {
  expect(new Set(supplementQuestions.map((q) => q.question)).size).toBe(49);
  expect(
    supplementQuestions.every(
      (q) =>
        q.sources?.length &&
        new Set(q.options.map((o) => o.text)).size === 3 &&
        q.explanation,
    ),
  ).toBe(true);
});
