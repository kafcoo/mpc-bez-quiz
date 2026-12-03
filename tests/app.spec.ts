import { test, expect, type Page } from "@playwright/test";
const nav = (page: Page, label: string) =>
  label === "Přehled"
    ? page.getByRole("link", { name: "MPC-BEZ · přehled" })
    : page
        .getByRole("navigation", { name: "Hlavní navigace" })
        .getByRole("button", { name: label, exact: true });
const extraQuestions = (page: Page) =>
  page.getByRole("switch", { name: "Zahrnout otázky navíc" });
const selectZt = (page: Page) =>
  page
    .getByRole("group", { name: "Typ testu" })
    .getByRole("button", { name: "Zápočtový test" })
    .click();
const groupsCard = (page: Page) =>
  page.getByRole("button", { name: "Procvičování podle skupin", exact: true });
async function openGroups(page: Page) {
  const button = groupsCard(page);
  if ((await button.getAttribute("aria-expanded")) === "false")
    await button.click();
}
async function group(page: Page, from = 1, to = 2) {
  await openGroups(page);
  await page.getByRole("button", { name: "Vlastní rozsah nebo téma" }).click();
  await page.getByLabel("Od otázky").fill(String(from));
  await page.getByLabel("Do otázky").fill(String(to));
  await page.getByLabel("Náhodné pořadí").uncheck();
  await page.getByRole("button", { name: "Spustit procvičování" }).click();
}
test.beforeEach(async ({ page }) => {
  await page.goto("/");
});
test("skupina, chyba, obnova, problémové otázky, dokončení a historie", async ({
  page,
}) => {
  await page.clock.install();
  await expect(
    page.getByRole("heading", { name: "Kontrolní test" }),
  ).toBeVisible();
  const presets = page.getByRole("region", {
    name: "Procvičování podle skupin",
  });
  await expect(presets).toHaveCount(0);
  await expect(groupsCard(page)).toHaveAttribute("aria-expanded", "false");
  await openGroups(page);
  await expect(groupsCard(page)).toHaveAttribute("aria-expanded", "true");
  await expect(presets.getByRole("button")).toHaveCount(5);
  await presets.getByRole("button", { name: "Otázky 49–62" }).click();
  await expect(page.locator(".quiz-progress")).toContainText("Otázka 1 z 14");
  await nav(page, "Přehled").click();
  page.once("dialog", (dialog) => dialog.accept());
  await group(page);
  await expect(page.locator(".quiz-progress")).toContainText("Otázka 1 z 2");
  await page
    .getByRole("button", { name: /v případě přetížení zařízení/ })
    .click();
  await expect(page.getByText("Nesprávná odpověď")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Pokračovat v testu" }).click();
  await expect(page.getByText("Nesprávná odpověď")).toBeVisible();
  await expect(page.locator(".answer:disabled")).toHaveCount(3);
  await page.getByRole("button", { name: "Další otázka" }).click();
  const options = await page.locator(".answer").allTextContents();
  await page.keyboard.press(
    String(options.findIndex((text) => text.includes("žlutá")) + 1),
  );
  await expect(
    page.getByRole("button", { name: "Dokončit test" }),
  ).toBeEnabled();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Výsledek testu" }),
  ).toBeVisible();
  await nav(page, "Moje výsledky").click();
  await expect(page.locator(".history-row")).toHaveCount(1);
  await expect(
    page.getByRole("heading", { name: "Nejčastější chyby" }),
  ).toBeVisible();
  await nav(page, "Přehled").click();
  await openGroups(page);
  const review = page.getByRole("button", {
    name: "Zopakovat otázky",
    exact: true,
  });
  await expect(review).toBeDisabled();
  await page.clock.fastForward(9 * 60_000);
  await expect(review).toBeDisabled();
  await page.clock.fastForward(60_000);
  await expect(review).toBeEnabled();
  await review.click();
  await page.getByRole("button", { name: "Spustit procvičování" }).click();
  await expect(page.locator(".quiz-progress")).toContainText("Otázka 1 z 1");
});
test("starší náhodný test se obnoví a vyhodnotí po vypršení limitu", async ({
  page,
}) => {
  await group(page, 1, 10);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("mpc-bez-v1")!);
    s.active.title = "Náhodný test";
    s.active.immediate = false;
    s.active.deadline = new Date(Date.now() + 60_000).toISOString();
    localStorage.setItem("mpc-bez-v1", JSON.stringify(s));
  });
  await page.reload();
  await page.getByRole("button", { name: "Pokračovat v testu" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.locator(".answer").first().click();
  await expect(page.locator(".feedback")).toHaveCount(0);
  await expect(page.locator(".explanation")).toHaveCount(0);
  await expect(page.locator(".quiz-progress")).not.toContainText("správně");
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("mpc-bez-v1")!);
    s.active.deadline = new Date(Date.now() - 1000).toISOString();
    localStorage.setItem("mpc-bez-v1", JSON.stringify(s));
  });
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Výsledek testu" }),
  ).toBeVisible();
  await expect(page.locator(".study-card")).toHaveCount(10);
});
test("přehled, lokální klíč, filtr, export a bezpečný import", async ({
  page,
}) => {
  await nav(page, "Přehled otázek").click();
  await expect(page.locator(".study-card")).toHaveCount(62);
  const studyHeading = page.getByRole("heading", {
    name: "Přehled otázek",
    exact: true,
  });
  const testSwitch = page.getByRole("group", { name: "Typ testu" });
  await selectZt(page);
  await expect(studyHeading).toBeVisible();
  await expect(page.locator(".study-card")).toHaveCount(146);
  await page.getByLabel("Skupina").selectOption("moodle-2026-12-01");
  await expect(page.locator(".study-card")).toHaveCount(60);
  await page.getByLabel("Skupina").selectOption("moodle-2026-12-01-doplneni");
  await expect(page.locator(".study-card")).toHaveCount(24);
  await testSwitch
    .getByRole("button", { name: "Kontrolní test", exact: true })
    .click();
  await expect(studyHeading).toBeVisible();
  await expect(page.locator(".study-card")).toHaveCount(62);
  await selectZt(page);
  await expect(studyHeading).toBeVisible();
  await expect(page.getByLabel("Skupina")).toHaveValue("all");
  await expect(page.locator(".study-card")).toHaveCount(146);
  for (const name of ["Moje výsledky", "Nastavení"]) {
    await nav(page, name).click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    await expect(testSwitch).toHaveCount(0);
  }
  await nav(page, "Přehled").click();
  await expect(
    testSwitch.getByRole("button", { name: "Zápočtový test", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await openGroups(page);
  await expect(
    page.getByRole("heading", { name: "Procvičování po 10 otázkách" }),
  ).toBeVisible();
  await nav(page, "Přehled otázek").click();
  await expect(page.locator(".study-card")).toHaveCount(146);
  await nav(page, "Přehled otázek").click();
  await expect(
    page.getByRole("heading", { name: "Procvičování po 10 otázkách" }),
  ).toBeVisible();
  await nav(page, "Přehled otázek").click();
  await page.getByLabel("Skupina").selectOption("moodle-2026-12-01");
  await expect(page.locator(".study-card")).toHaveCount(60);
  await expect(extraQuestions(page)).not.toBeChecked();
  await extraQuestions(page).check();
  await expect(page.locator(".study-card")).toHaveCount(60);
  await page.getByLabel("Skupina").selectOption("extra");
  await expect(page.locator(".study-card")).toHaveCount(133);
  await page.getByLabel("Skupina").selectOption("kt");
  await expect(page.locator(".study-card")).toHaveCount(62);
  await page.getByLabel("Vyhledat otázku").fill("Doplňující pospojování");
  await expect(page.locator(".study-card")).toHaveCount(1);
  await page.getByRole("button", { name: "Ukázat odpovědi" }).click();
  await expect(page.locator(".key-correct")).toContainText(
    "zlepšení ochrany základní",
  );
  await expect(
    page.getByRole("button", { name: "Upravit lokální klíč" }),
  ).toHaveCount(0);
  await page.getByLabel("Skupina").selectOption("extra");
  await page.getByLabel("Vyhledat otázku").fill("Ideálním rezistorem 100 Ω");
  await page.getByRole("button", { name: "Upravit lokální klíč" }).click();
  await page
    .getByRole("combobox", { name: "Správná odpověď", exact: true })
    .selectOption("2");
  await page.getByLabel("Stav ověření").selectOption("verified");
  await page.getByRole("button", { name: "Uložit lokální změnu" }).click();
  await expect(page.locator(".key-correct")).toContainText("5 V.");
  await nav(page, "Nastavení").click();
  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Exportovat postup", exact: true })
    .click();
  const file = await downloadEvent;
  expect(file.suggestedFilename()).toBe("mpc-bez-postup.json");
  const original = await page.evaluate(() =>
    localStorage.getItem("mpc-bez-v1"),
  );
  await page.locator("input[type=file]").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":9}'),
  });
  await expect(page.getByRole("status")).toContainText("Neplatná");
  expect(await page.evaluate(() => localStorage.getItem("mpc-bez-v1"))).toBe(
    original,
  );
  page.once("dialog", (d) => d.accept());
  await page.locator("input[type=file]").setInputFiles({
    name: "good.json",
    mimeType: "application/json",
    buffer: Buffer.from(original!),
  });
  await expect(page.getByRole("status")).toContainText("úspěšně obnovena");
});
test("přepínač odemkne sloučenou sadu a rozehraný trénink přežije jeho vypnutí", async ({
  page,
}) => {
  await selectZt(page);
  await openGroups(page);
  const set = page.getByLabel("Sada pro procvičování");
  const repeat = page.getByRole("button", {
    name: "Zopakovat otázky",
    exact: true,
  });
  await expect(repeat).toBeVisible();
  await expect(repeat).toBeDisabled();
  await expect(page.getByText("Další možnosti", { exact: true })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", {
      name: /Náhodný test|Simulace ZT ze 146|Nové otázky ZT/,
    }),
  ).toHaveCount(0);
  await expect(set.locator("option[value=extra]")).toHaveCount(0);
  await extraQuestions(page).check();
  await expect(set.locator("option[value=extra]")).toHaveText(
    "Otázky navíc (133)",
  );
  await set.selectOption("extra");
  await page
    .getByRole("button", { name: "Procvičit celou vybranou sadu", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Spustit procvičování", exact: true })
    .click();
  await expect(page.locator(".quiz-progress")).toContainText("Otázka 1 z 133");
  const attempt = await page.evaluate(
    () => JSON.parse(localStorage.getItem("mpc-bez-v1")!).active,
  );
  expect(attempt.questions).toHaveLength(133);
  expect(
    attempt.questions.every((q: { id: string }) => /^(zt|dop)-/.test(q.id)),
  ).toBe(true);
  expect(attempt.deadline).toBeNull();
  expect(attempt.immediate).toBe(true);
  await page.locator(".answer").first().click();
  await expect(page.locator(".feedback")).toBeVisible();
  await page.reload();
  await openGroups(page);
  await expect(extraQuestions(page)).toBeChecked();
  await extraQuestions(page).uncheck();
  await expect(set.locator("option[value=extra]")).toHaveCount(0);
  await page.getByRole("button", { name: "Pokračovat v testu" }).click();
  await expect(page.locator(".feedback")).toBeVisible();
});

test("vlastní skupina ZT respektuje sadu, rozsah i téma", async ({ page }) => {
  await selectZt(page);
  await openGroups(page);
  const set = page.getByLabel("Sada pro procvičování");
  const open = page.getByRole("button", { name: "Vlastní rozsah nebo téma" });
  const dialog = page.getByRole("dialog", { name: "Výběr skupiny" });
  const from = dialog.getByLabel("Od otázky");
  const to = dialog.getByLabel("Do otázky");
  const topic = dialog.getByLabel("nebo podle tématu");
  const start = dialog.getByRole("button", { name: "Spustit procvičování" });
  await set.selectOption("moodle-2026-12-01");
  await open.click();
  await expect(from).toHaveValue("196");
  await expect(to).toHaveValue("205");
  await from.fill("195");
  await expect(start).toBeDisabled();
  await from.fill("200");
  await to.fill("203");
  await start.click();
  await expect(page.locator(".quiz-progress")).toContainText("Otázka 1 z 4");
  const numbers = await page.evaluate(() => {
    const attempt = JSON.parse(localStorage.getItem("mpc-bez-v1")!).active;
    return attempt.questions
      .map((q: { originalNumber: number }) => q.originalNumber)
      .sort((a: number, b: number) => a - b);
  });
  expect(numbers).toEqual([200, 201, 202, 203]);
  await page.getByRole("button", { name: "Uložit a zpět na přehled" }).click();
  await extraQuestions(page).check();
  await set.selectOption("extra");
  await open.click();
  await expect(from).toHaveValue("63");
  await topic.selectOption("První pomoc");
  page.once("dialog", (confirmation) => confirmation.accept());
  await start.click();
  await expect(page.locator(".quiz-progress")).toContainText("Otázka 1 z 10");
});

test("kompletní test zachovává dostupnost a rozložení", async ({ page }) => {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
  await page.getByRole("button", { name: "Kompletní test" }).click();
  await expect(
    page.getByText("Vynechat otázky k ověření", { exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Spustit procvičování" }).click();
  await expect(page.locator(".quiz-progress")).toContainText("z 62");
  await page.getByRole("button", { name: "Označit jako obtížnou" }).click();
  await expect(
    page.getByRole("button", { name: "Označit jako obtížnou" }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});

test("všech 62 otázek, tmavý režim, potvrzený reset a fokus dialogu", async ({
  page,
}) => {
  await openGroups(page);
  await page.getByRole("button", { name: "Vlastní rozsah nebo téma" }).click();
  await page.keyboard.press("Shift+Tab");
  await expect(
    page.getByRole("button", { name: "Spustit procvičování" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const training = page.getByRole("button", {
    name: "Kompletní test",
    exact: true,
  });
  await training.click();
  await expect(training).toHaveAttribute("aria-expanded", "true");
  await expect(groupsCard(page)).toHaveAttribute("aria-expanded", "false");
  await expect(
    page.getByRole("region", { name: "Kompletní test", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Spustit procvičování" }).click();
  await expect(page.locator(".quiz-progress")).toContainText("z 62");
  await page.locator(".answer").first().click();
  const toggle = page.getByRole("button", { name: "Tmavý režim" });
  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await nav(page, "Nastavení").click();
  await expect(
    page.getByRole("checkbox", { name: "Tmavý režim" }),
  ).toBeChecked();
  await expect(
    page.getByRole("checkbox", { name: /Vynechat otázky/ }),
  ).toHaveCount(0);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await nav(page, "Nastavení").click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Resetovat statistiky" }).click();
  const state = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("mpc-bez-v1")!),
  );
  expect(state.answers).toEqual([]);
  expect(state.active).toBeNull();
  expect(state.settings.dark).toBe(true);
});

test("dřívější lokální klíč neovlivní bodování nové sady KT", async ({
  page,
}) => {
  await nav(page, "Nastavení").click();
  const original = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("mpc-bez-v1")!),
  );
  await nav(page, "Přehled").click();
  await group(page, 7, 7);
  const question = await page.evaluate(
    () => JSON.parse(localStorage.getItem("mpc-bez-v1")!).active.questions[0],
  );
  await page.evaluate(
    ({ original, question }) => {
      original.overrides[question.id] = {
        ...question,
        correctAnswerId: "2",
        keyRevision: "2026-11-10",
      };
      localStorage.setItem("mpc-bez-v1", JSON.stringify(original));
    },
    { original, question },
  );
  await page.reload();
  await expect(page.getByText(/dřívější lokální úpravy KT/)).toBeVisible();
  await group(page, 7, 7);
  await page.getByRole("button", { name: /zlepšení ochrany základní/ }).click();
  await expect(page.locator(".answer.correct")).toContainText(
    "zlepšení ochrany základní",
  );
  await expect(page.locator(".explanation")).toContainText(
    "Žádná možnost přesně nevystihuje",
  );
  await page.reload();
  await page.getByRole("button", { name: "Pokračovat v testu" }).click();
  await expect(page.locator(".answer.correct")).toContainText(
    "zlepšení ochrany základní",
  );
});

for (const [number, old, first] of [
  [
    20,
    "mezi živými částmi a zemí musí být dvojitá či zesílená izolace",
    "mezi živými části a zemí musí být základní izolace",
  ],
  [60, "chránícím před nahodilým dotykem", "chránícím před úmyslným dotykem"],
] as const)
  test(
    "otázka " + number + " boduje původní první možnost i po promíchání",
    async ({ page }) => {
      await group(page, number, number);
      await page.getByRole("button", { name: new RegExp(old + "$") }).click();
      await expect(page.locator(".answer.incorrect")).toContainText(old);
      await expect(page.locator(".answer.correct")).toContainText(first);
      await expect(page.locator(".explanation")).toContainText(
        "Správná odpověď podle klíče KT",
      );
    },
  );

test("starší rozpracovaný test zůstane zachovaný s upozorněním na revizi", async ({
  page,
}) => {
  await group(page, 1, 1);
  await page
    .getByRole("button", { name: /v případě poruchy zařízení/ })
    .click();
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("mpc-bez-v1")!);
    delete s.active.questions[0].keyRevision;
    localStorage.setItem("mpc-bez-v1", JSON.stringify(s));
  });
  await page.reload();
  await page.getByRole("button", { name: "Pokračovat v testu" }).click();
  await expect(
    page.getByText(/Tento test používá starší revizi klíče/),
  ).toBeVisible();
  await expect(
    page.getByText("Správná odpověď podle klíče", { exact: true }),
  ).toBeVisible();
});

test("ZT má 60 otázek, umožní návrat a po odevzdání počítá i přeskočené otázky", async ({
  page,
}) => {
  await selectZt(page);
  await page
    .getByRole("button", { name: "Simulace zápočtového testu" })
    .click();
  await page.getByRole("button", { name: "Zahájit test" }).click();
  await expect(page.getByRole("timer")).toHaveText(/60:00|59:5[0-9]/);
  await expect(page.locator(".quiz-progress")).toContainText("Otázka 1 z 60");
  await page.locator(".answer").first().click();
  await page.getByRole("button", { name: "Otázka 60, nezodpovězena" }).click();
  await expect(page.locator(".quiz-progress")).toContainText("Otázka 60 z 60");
  await page.reload();
  await page.getByRole("button", { name: "Pokračovat v testu" }).click();
  await page.getByRole("button", { name: "Otázka 1, zodpovězena" }).click();
  await expect(page.locator(".answer").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator(".answer").nth(1).click();
  await expect(page.locator(".answer").nth(1)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".explanation")).toHaveCount(0);
  await expect(page.locator(".quiz-progress")).toContainText("1 zodpovězeno");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Odevzdat test" }).click();
  await expect(page.getByText("Bodů v simulaci")).toBeVisible();
  await expect(page.locator(".study-card")).toHaveCount(60);
  await expect(page.locator(".stats-grid")).toContainText("59");
});

test("vypršení ZT vyhodnotí rozpracované odpovědi", async ({ page }) => {
  await selectZt(page);
  await page
    .getByRole("button", { name: "Simulace zápočtového testu" })
    .click();
  await page.getByRole("button", { name: "Zahájit test" }).click();
  await page.locator(".answer").first().click();
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("mpc-bez-v1")!);
    s.active.deadline = new Date(Date.now() - 1000).toISOString();
    localStorage.setItem("mpc-bez-v1", JSON.stringify(s));
  });
  await page.reload();
  await expect(page.getByText("Bodů v simulaci")).toBeVisible();
  await expect(page.locator(".study-card")).toHaveCount(60);
});

test("simulace ZT prioritizuje KT a VUT i po zapnutí otázek navíc", async ({
  page,
}) => {
  await selectZt(page);
  const simulate = page.getByRole("button", {
    name: "Simulace zápočtového testu",
    exact: true,
  });
  const start = page.getByRole("button", { name: "Zahájit test", exact: true });
  await simulate.click();
  await expect(simulate).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("region", {
      name: "Simulace zápočtového testu",
      exact: true,
    }),
  ).toContainText("Losuje se ze 146 otázek KT a testů VUT");
  await start.click();
  await expect(page.locator(".quiz-progress")).toContainText("Otázka 1 z 60");
  const drawn = () =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem("mpc-bez-v1")!).active.questions.map(
        (q: { id: string }) => q.id,
      ),
    ) as Promise<string[]>;
  expect((await drawn()).every((id) => /^(bez|moodle)-/.test(id))).toBe(true);
  await page.getByRole("button", { name: "Uložit a zpět na přehled" }).click();
  await openGroups(page);
  await extraQuestions(page).check();
  await simulate.click();
  await expect(
    page.getByRole("region", {
      name: "Simulace zápočtového testu",
      exact: true,
    }),
  ).toContainText(
    "48 otázek ze 146 otázek KT a testů VUT a 12 ze 133 otázek navíc",
  );
  page.once("dialog", (dialog) => dialog.accept());
  await start.click();
  await expect(page.getByRole("timer")).toBeVisible();
  const ids = await drawn();
  expect(new Set(ids).size).toBe(60);
  expect(ids.filter((id) => /^(bez|moodle)-/.test(id))).toHaveLength(48);
  expect(ids.filter((id) => /^(zt|dop)-/.test(id))).toHaveLength(12);
  await page.locator(".answer").first().click();
  await expect(page.locator(".explanation")).toHaveCount(0);
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Odevzdat test", exact: true })
    .click();
  await expect(page.getByText("Bodů v simulaci")).toBeVisible();
  await expect(page.locator(".study-card")).toHaveCount(60);
});

test("bloky ZT zahrnují všechny sady a zachovají předchozí výsledky", async ({
  page,
}) => {
  await group(page, 1, 1);
  await page.locator(".answer").first().click();
  await page.getByRole("button", { name: "Dokončit test" }).click();
  await nav(page, "Přehled").click();
  await selectZt(page);
  await openGroups(page);

  const set = page.getByLabel("Sada pro procvičování");
  const blocks = page
    .getByRole("region", { name: "Procvičování po 10 otázkách" })
    .getByRole("button");
  await expect(blocks).toHaveCount(15);
  await expect(blocks.nth(6)).toContainText("61–62, 196–203");
  await expect(blocks.last()).toContainText("274–279");
  await blocks.last().click();
  await expect(page.locator(".quiz-progress")).toContainText("Otázka 1 z 6");
  await nav(page, "Přehled").click();
  await set.selectOption("kt");
  await expect(blocks.last()).toContainText("61–62");
  page.once("dialog", (dialog) => dialog.accept());
  await blocks.last().click();
  await expect(
    page.getByRole("heading", {
      name: "ZT · Původní otázky kontrolního testu · 61–62",
    }),
  ).toBeVisible();
  for (const action of ["Další otázka", "Dokončit test"]) {
    await page.locator(".answer").first().click();
    await page.getByRole("button", { name: action, exact: true }).click();
  }
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("mpc-bez-v1")!);
    s.history[0].title = "ZT · Stará sada · otázky KT · 61–62";
    localStorage.setItem("mpc-bez-v1", JSON.stringify(s));
  });
  await page.reload();
  await openGroups(page);
  await set.selectOption("kt");
  await expect(blocks.last()).toContainText("Naposledy");
  await expect(set.locator("option[value=extra]")).toHaveCount(0);
  await extraQuestions(page).check();
  await set.selectOption("extra");
  await expect(blocks).toHaveCount(14);
  await expect(blocks.last()).toContainText("193–195");
  await extraQuestions(page).uncheck();
  await expect(set).toHaveValue("all");
  await set.selectOption("moodle-2026-12-01-doplneni");
  await expect(blocks).toHaveCount(3);
  await expect(blocks.last()).toContainText("276–279");
  await set.selectOption("moodle-2026-12-01");
  await expect(blocks).toHaveCount(6);

  for (const correct of [false, true]) {
    await blocks.first().click();
    await expect(page.locator(".quiz-progress")).toContainText("Otázka 1 z 10");
    const questions = (await page.evaluate(
      () => JSON.parse(localStorage.getItem("mpc-bez-v1")!).active.questions,
    )) as {
      id: string;
      options: { id: string }[];
      correctAnswerId: string;
    }[];
    expect(questions.map((q) => q.id).sort()).toEqual(
      Array.from(
        { length: 10 },
        (_, i) => `moodle-2026-12-01-${String(i + 1).padStart(2, "0")}`,
      ),
    );
    for (const [i, q] of questions.entries()) {
      const index = q.options.findIndex(
        (o) => (o.id === q.correctAnswerId) === correct,
      );
      await page.locator(".answer").nth(index).click();
      if (i === 0)
        await expect(page.locator(".explanation")).toContainText(
          "Správná odpověď podle Moodle",
        );
      await page
        .getByRole("button", {
          name: i === 9 ? "Dokončit test" : "Další otázka",
        })
        .click();
    }
    await nav(page, "Přehled").click();
  }
  await expect(blocks.first()).toContainText("Naposledy 100 % · Dříve 0 %");
  await page.reload();
  await openGroups(page);
  await expect(set).toBeVisible();
  await nav(page, "Moje výsledky").click();
  await expect(page.locator(".history-row")).toHaveCount(4);
  await expect(page.locator(".history-row").last()).toContainText(
    "Výběr skupiny",
  );
});

test("simulace KT má 40 různých otázek, drží odpovědi a boduje po odevzdání", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "Simulace kontrolního testu", exact: true })
    .click();
  await page.getByRole("button", { name: "Zahájit test" }).click();
  await expect(page.locator(".quiz-progress")).toContainText("Otázka 1 z 40");
  await expect(page.getByRole("timer")).toHaveCount(0);
  const attempt = await page.evaluate(
    () => JSON.parse(localStorage.getItem("mpc-bez-v1")!).active,
  );
  const ids = attempt.questions.map((q: { id: string }) => q.id);
  expect(new Set(ids).size).toBe(40);
  expect(ids.every((id: string) => id.startsWith("bez-"))).toBe(true);
  const question = attempt.questions[0];
  const index = question.options.findIndex(
    (o: { id: string }) => o.id === question.correctAnswerId,
  );
  await page
    .locator(".answer")
    .nth((index + 1) % 3)
    .click();
  await expect(page.locator(".explanation")).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: "Pokračovat v testu" }).click();
  await expect(page.locator(".answer").nth((index + 1) % 3)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator(".answer").nth(index).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Odevzdat test" }).click();
  await expect(page.locator(".stats-grid")).toContainText("1 / 40");
  await expect(page.locator(".stats-grid")).toContainText("39");
  await nav(page, "Moje výsledky").click();
  await expect(
    page.getByRole("region", { name: "Úspěšnost podle sad" }),
  ).toContainText("100 %");
  await expect(
    page.getByRole("region", { name: "Dny tréninku" }),
  ).toContainText("Odpovědi: 1");
  await expect(page.locator(".history-row")).toHaveCount(1);
});

test("trénink všech sad má 146 výchozích otázek i po výběru jedné sady", async ({
  page,
}) => {
  await selectZt(page);
  await openGroups(page);
  await page
    .getByLabel("Sada pro procvičování")
    .selectOption("moodle-2026-12-01");
  await page.getByRole("button", { name: "Trénink všech sad" }).click();
  await page.getByRole("button", { name: "Spustit procvičování" }).click();
  await expect(page.locator(".quiz-progress")).toContainText("Otázka 1 z 146");
  const ids = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("mpc-bez-v1")!).active.questions.map(
      (q: { id: string }) => q.id,
    ),
  );
  expect(new Set(ids).size).toBe(146);
  await page.locator(".answer").first().click();
  await expect(page.locator(".feedback")).toBeVisible();
});
