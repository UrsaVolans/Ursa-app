// Scenarios are identical for the prototype and new version: elements are matched by user-visible labels.
// Tap instead of click: cards have a long press (≈0.4 s) for dragging — Playwright mouse click triggers it.
const btn = (p, name, o = {}) => p.getByRole("button", { name, ...o }).first();
const wait = (p, ms = 350) => p.waitForTimeout(ms);
export const click = async (p, loc) => {
  try {
    await loc.scrollIntoViewIfNeeded({ timeout: 5000 });
  } catch {
    await loc
      .evaluate((el) => el.scrollIntoView({ block: "center", inline: "center" }))
      .catch(() => {});
  }
  try {
    await loc.tap({ timeout: 6000 });
  } catch {
    await loc.click({ timeout: 6000, force: true });
  }
  await wait(p);
};
const navRoot = (p) => p.getByRole("navigation", { name: "Разделы" });
const nav = (p, name) =>
  navRoot(p)
    .getByRole("link", { name, exact: true })
    .or(navRoot(p).getByRole("button", { name, exact: true }))
    .first();
const hold = async (p, loc) => {
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  // Long tap via touch: habits bindLongPress listens to touchstart.
  const touch = p.touchscreen;
  if (touch) {
    await touch.tap(x, y).catch(() => {});
    await p.evaluate(
      ({ x, y }) => {
        const el = document.elementFromPoint(x, y);
        if (!el) return;
        const t = {
          identifier: 1,
          target: el,
          clientX: x,
          clientY: y,
          pageX: x,
          pageY: y,
          radiusX: 1,
          radiusY: 1,
          rotationAngle: 0,
          force: 1,
        };
        el.dispatchEvent(
          new TouchEvent("touchstart", {
            bubbles: true,
            cancelable: true,
            touches: [t],
            targetTouches: [t],
            changedTouches: [t],
          }),
        );
      },
      { x, y },
    );
    await wait(p, 750);
    await p.evaluate(
      ({ x, y }) => {
        const el = document.elementFromPoint(x, y) || document.body;
        const t = {
          identifier: 1,
          target: el,
          clientX: x,
          clientY: y,
          pageX: x,
          pageY: y,
          radiusX: 1,
          radiusY: 1,
          rotationAngle: 0,
          force: 1,
        };
        el.dispatchEvent(
          new TouchEvent("touchend", {
            bubbles: true,
            cancelable: true,
            touches: [],
            targetTouches: [],
            changedTouches: [t],
          }),
        );
      },
      { x, y },
    );
  } else {
    await p.mouse.move(x, y);
    await p.mouse.down();
    await wait(p, 750);
    await p.mouse.up();
  }
  await wait(p, 500);
};
const monthLabel = () => {
  // Matches day-strip aria-label: nominative month ("9 декабрь"), not genitive.
  const months = [
    "январь",
    "февраль",
    "март",
    "апрель",
    "май",
    "июнь",
    "июль",
    "август",
    "сентябрь",
    "октябрь",
    "ноябрь",
    "декабрь",
  ];
  return months[new Date(Date.now() - 4 * 3600e3).getMonth()];
};
const day = async (p, n) => {
  const loc = btn(p, new RegExp("^" + n + " " + monthLabel()));
  // The day may be outside the visible strip — scroll it into the tap zone.
  await loc.evaluate((el) => el.scrollIntoView({ inline: "center", block: "nearest" }));
  await wait(p, 300);
  await click(p, loc);
};
const mode = async (p, name) => {
  await click(p, btn(p, /^Группировка/));
  await click(p, p.getByRole("menuitemradio", { name }).first());
};
const scrollEnd = async (p) => {
  await p.evaluate(() => {
    window.scrollTo(0, 99999);
    document.querySelectorAll(".sheet.on, [data-slot=sheet], [role=dialog]").forEach((e) => {
      e.scrollTop = 99999;
    });
  });
  await wait(p, 400);
};
const openProject = async (p, name = "Огород на балконе") => {
  await click(p, nav(p, "Проекты"));
  const card = p
    .getByRole("button", { name: new RegExp(name) })
    .or(p.locator(".pcard, [data-slot=pcard], .proj").filter({ hasText: name }))
    .first();
  await click(p, card);
  await wait(p, 600);
};
const openTask = async (p, t) => {
  // Next: card with aria-label = title. Proto: button.tbody (accessible name is broader than exact).
  const nextCard = p.getByRole("button", { name: t, exact: true });
  const protoBody = p.locator("button.tbody").filter({ hasText: t });
  if (await nextCard.count()) await click(p, nextCard.first());
  else await click(p, protoBody.first());
};
const openHabit = async (p, t) => {
  const byRole = p.getByRole("button", { name: new RegExp("^" + t + "\\b") });
  if (await byRole.count()) await click(p, byRole.first());
  else await click(p, p.getByText(t, { exact: true }).first());
};
const noteCard = (p, text) => click(p, p.getByText(text).first());

// Neither captured nor compared: the long tap is checked by the owner on an iPhone (#203). The scenario step
// marks a habit and mutates data (each run +1,000 steps), and the new version (pointer events) ignores synthetic touchstart.
export const NOT_COMPARED = new Set(["28-habit-mark"]);

// [name, steps, cleanup steps (to restore initial state)]
export const SCENARIOS = [
  ["01-today", async (_p) => {}],
  [
    "02-today-bottom",
    async (p) => {
      await scrollEnd(p);
    },
  ],
  [
    "03-mode-menu",
    async (p) => {
      await click(p, btn(p, /^Группировка/));
    },
  ],
  [
    "04-mode-spheres",
    async (p) => {
      await mode(p, /По сферам/);
    },
    async (p) => {
      await mode(p, /Утро · день · вечер/);
    },
  ],
  [
    "05-mode-projects",
    async (p) => {
      await mode(p, /По проектам/);
    },
    async (p) => {
      await mode(p, /Утро · день · вечер/);
    },
  ],
  [
    "06-mode-now",
    async (p) => {
      await mode(p, /Сейчас и Потом/);
    },
    async (p) => {
      await mode(p, /Утро · день · вечер/);
    },
  ],
  [
    "07-filter-tasks",
    async (p) => {
      await click(p, btn(p, "Задачи", { exact: true }));
    },
    async (p) => {
      await click(p, btn(p, "Все", { exact: true }));
    },
  ],
  [
    "08-filter-habits",
    async (p) => {
      await click(p, btn(p, "Привычки", { exact: true }));
    },
    async (p) => {
      await click(p, btn(p, "Все", { exact: true }));
    },
  ],
  [
    "09-day-yesterday",
    async (p) => {
      await day(p, 8);
    },
  ],
  [
    "10-day-tomorrow",
    async (p) => {
      await day(p, 10);
    },
  ],
  [
    "11-day-empty",
    async (p) => {
      await day(p, 14);
    },
  ],
  [
    "12-inbox",
    async (p) => {
      await click(p, btn(p, /^Входящие и когда-нибудь/));
    },
  ],
  [
    "13-inbox-sort",
    async (p) => {
      await click(p, btn(p, /^Входящие и когда-нибудь/));
      await click(p, btn(p, "Сортировать"));
    },
  ],
  [
    "14-task-new",
    async (p) => {
      await click(p, btn(p, "Добавить в «Утро»"));
    },
  ],
  [
    "15-task-new-more",
    async (p) => {
      await click(p, btn(p, "Добавить в «Утро»"));
      await click(p, btn(p, "Ещё"));
    },
  ],
  [
    "16-task-edit",
    async (p) => {
      await openTask(p, "Позвонить в банк");
    },
  ],
  [
    "17-task-edit-note",
    async (p) => {
      await openTask(p, "Полить рассаду");
    },
  ],
  [
    "18-task-edit-time",
    async (p) => {
      await openTask(p, "Полить рассаду");
      await click(p, btn(p, /Затрачено|^\d+м$|^30м/));
    },
  ],
  [
    "19-task-edit-project-menu",
    async (p) => {
      await openTask(p, "Полить рассаду");
      await click(p, btn(p, /Огород на балконе|Без проекта/));
    },
  ],
  [
    "20-task-edit-more",
    async (p) => {
      await openTask(p, "Позвонить в банк");
      await click(p, btn(p, "Ещё"));
    },
  ],
  [
    "21-task-delete-confirm",
    async (p) => {
      await openTask(p, "Позвонить в банк");
      await click(p, btn(p, "Ещё"));
      await click(p, p.getByRole("menuitem", { name: "Удалить" }).first());
    },
  ],
  [
    "22-habit-new",
    async (p) => {
      await click(p, btn(p, "Добавить в «Утро»"));
      await click(p, btn(p, "Привычка", { exact: true }));
    },
  ],
  [
    "23-habit-new-count",
    async (p) => {
      await click(p, btn(p, "Добавить в «Утро»"));
      await click(p, btn(p, "Привычка", { exact: true }));
      await click(p, p.getByRole("radio", { name: "По разам", exact: true }));
    },
  ],
  [
    "24-habit-new-time",
    async (p) => {
      await click(p, btn(p, "Добавить в «Утро»"));
      await click(p, btn(p, "Привычка", { exact: true }));
      await click(p, p.getByRole("radio", { name: "По времени", exact: true }));
    },
  ],
  [
    "25-habit-new-amount-quit",
    async (p) => {
      await click(p, btn(p, "Добавить в «Утро»"));
      await click(p, btn(p, "Привычка", { exact: true }));
      await click(p, p.getByRole("radio", { name: "По количеству", exact: true }));
      // Proto: radio "Бросить"; next: Segmented → regular button.
      const quit = p
        .getByRole("radio", { name: "Бросить", exact: true })
        .or(p.getByRole("button", { name: "Бросить", exact: true }));
      await click(p, quit.first());
    },
  ],
  [
    "26-habit-edit",
    async (p) => {
      await openHabit(p, "Вода");
    },
  ],
  [
    "27-habit-edit-bottom",
    async (p) => {
      await openHabit(p, "Вода");
      await scrollEnd(p);
    },
  ],
  [
    "28-habit-mark",
    async (p) => {
      await hold(
        p,
        p
          .getByLabel(/^Отметить|^Снять/)
          .filter({ hasText: /^\d/ })
          .first(),
      );
    },
  ],
  [
    "30-projects-big",
    async (p) => {
      await click(p, nav(p, "Проекты"));
    },
  ],
  [
    "31-projects-bottom",
    async (p) => {
      await click(p, nav(p, "Проекты"));
      await scrollEnd(p);
    },
  ],
  [
    "32-projects-grid",
    async (p) => {
      await click(p, nav(p, "Проекты"));
      await click(p, btn(p, "Сетка в две колонки"));
    },
    async (p) => {
      await click(p, btn(p, "Крупные карточки"));
    },
  ],
  [
    "33-projects-next-year",
    async (p) => {
      await click(p, nav(p, "Проекты"));
      await click(
        p,
        p
          .getByRole("group", { name: "Год" })
          .getByText(String(new Date().getFullYear() + 1))
          .first(),
      );
    },
  ],
  [
    "34-project-new",
    async (p) => {
      await click(p, nav(p, "Проекты"));
      await click(p, btn(p, /Добавить проект/));
    },
  ],
  [
    "35-project-screen",
    async (p) => {
      await openProject(p);
    },
  ],
  [
    "36-project-screen-mid",
    async (p) => {
      await openProject(p);
      await p.evaluate(() => window.scrollBy(0, 650));
      await wait(p, 400);
    },
  ],
  [
    "37-project-screen-bottom",
    async (p) => {
      await openProject(p);
      await scrollEnd(p);
    },
  ],
  [
    "38-project-no-cover",
    async (p) => {
      await openProject(p, "Ремонт кухни");
    },
  ],
  [
    "39-project-edit",
    async (p) => {
      await openProject(p);
      await click(p, btn(p, "Настройки проекта"));
    },
  ],
  [
    "40-project-edit-bottom",
    async (p) => {
      await openProject(p);
      await click(p, btn(p, "Настройки проекта"));
      await scrollEnd(p);
    },
  ],
  [
    "41-project-icon-picker",
    async (p) => {
      await openProject(p);
      await click(p, btn(p, "Настройки проекта"));
      await click(p, btn(p, "Выбрать иконку"));
    },
  ],
  [
    "42-project-note-new",
    async (p) => {
      await openProject(p);
      await click(p, btn(p, "Заметки", { exact: true }));
      await click(p, btn(p, /Добавить заметку|Записать заметку/));
    },
  ],
  [
    "43-project-note-edit",
    async (p) => {
      await openProject(p);
      await click(p, btn(p, "Заметки", { exact: true }));
      await noteCard(p, "Ящики привезли");
    },
  ],
  [
    "44-project-photo-view",
    async (p) => {
      await openProject(p);
      await click(p, btn(p, "Заметки", { exact: true }));
      await click(p, p.locator('img.pnote-photo, img[alt^="Фото"]').first());
    },
  ],
  [
    "50-spheres",
    async (p) => {
      await click(p, nav(p, "Сферы"));
    },
  ],
  [
    "51-sphere-edit",
    async (p) => {
      await click(p, nav(p, "Сферы"));
      const sphere = p
        .getByRole("button", { name: /^Дом\b/ })
        .or(p.locator(".scard, [data-slot=scard]").filter({ hasText: /^Дом$/ }))
        .or(p.locator("#v-spheres b, [aria-label=Сферы] b").filter({ hasText: "Дом" }))
        .first();
      await click(p, sphere);
    },
  ],
  [
    "52-sphere-new",
    async (p) => {
      await click(p, nav(p, "Сферы"));
      await click(p, btn(p, /Добавить сферу/));
    },
  ],
  [
    "60-diary",
    async (p) => {
      await click(p, nav(p, "Дневник"));
    },
  ],
  [
    "70-settings",
    async (p) => {
      await click(p, btn(p, "Настройки"));
    },
  ],
  [
    "71-settings-bottom",
    async (p) => {
      await click(p, btn(p, "Настройки"));
      await scrollEnd(p);
    },
  ],
  [
    "72-settings-wipe-confirm",
    async (p) => {
      await click(p, btn(p, "Настройки"));
      await click(p, btn(p, "Стереть всё"));
    },
    async (p) => {
      await click(p, btn(p, "Отмена"));
    },
  ],
  [
    "80-feedback",
    async (p) => {
      await click(p, btn(p, "Идея или баг"));
    },
  ],
  [
    "81-feedback-idea",
    async (p) => {
      await click(p, btn(p, "Идея или баг"));
      await click(p, btn(p, "Идея", { exact: true }));
    },
  ],
];
