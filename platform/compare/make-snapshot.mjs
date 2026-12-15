// Fictitious dataset in "Download everything" format (prototype, schemaVersion 1).
// Everything is fabricated: there is no real user data here. Dates are relative to the app's today (day starts at 4:00).
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

import { S } from "./lib.mjs";
const out = process.argv[2] || S + "/snapshot.json";
const ymd = (d) =>
  d.getFullYear() +
  "-" +
  String(d.getMonth() + 1).padStart(2, "0") +
  "-" +
  String(d.getDate()).padStart(2, "0");
const T = ymd(new Date(Date.now() - 4 * 3600e3));
const shift = (day, n) => {
  const d = new Date(day + "T12:00:00");
  d.setDate(d.getDate() + n);
  return ymd(d);
};
const year = Number(T.slice(0, 4));
const stamp = "2026-11-01T09:00:00.000Z";
const rec = (o) => Object.assign({ createdAt: stamp, updatedAt: stamp, deletedAt: null }, o);

// small gradient image (PNG) for cover and photo
function png(w, h, c1, c2) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const t = (x / w + y / h) / 2,
        o = y * (w * 3 + 1) + 1 + x * 3;
      for (let k = 0; k < 3; k++) raw[o + k] = Math.round(c1[k] + (c2[k] - c1[k]) * t);
    }
  }
  const crcT = new Int32Array(256).map((_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c;
  });
  const crc = (buf) => {
    let c = -1;
    for (const b of buf) c = crcT[(c ^ b) & 255] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const file = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return "data:image/png;base64," + file.toString("base64");
}
const COVER = png(320, 180, [120, 190, 140], [60, 130, 170]);
const PHOTO = png(240, 240, [240, 170, 100], [200, 110, 150]);

const COLORS = [
  "#F08A3C",
  "#4CC38A",
  "#3CC4E8",
  "#8B6CF0",
  "#F06CA8",
  "#F2B730",
  "#4C8DF0",
  "#F0605A",
];
const CLASSIC = [
  ["Семья и друзья", "people", "близкие, друзья, общение"],
  ["Партнёр", "heart", "отношения, время вдвоём"],
  ["Карьера", "case", "работа, учёба для работы"],
  ["Финансы", "coin", "деньги, бюджет, накопления"],
  ["Здоровье", "leaf", "тело, сон, питание, движение"],
  ["Дом", "home", "быт, уют, порядок"],
  ["Досуг и творчество", "smile", "хобби, творчество, игры"],
  ["Личностный рост", "sprout", "развитие, обучение, осознанность"],
];
const sid = (i) => "sphere-" + (i + 1);
const spheres = CLASSIC.map(([title, icon, includes], i) =>
  rec({
    id: sid(i),
    title,
    icon,
    includes,
    color: COLORS[i],
    order: i + 1,
    vision: "",
    archived: false,
  }),
);

const projects = [
  rec({
    id: "p-garden",
    title: "Огород на балконе",
    vision: "Свежая зелень к лету: ящики, рассада, полив по расписанию",
    icon: "sprout",
    cover: COVER,
    sphereIds: [sid(5), sid(4)],
    year,
    deadline: shift(T, 12),
    status: "active",
    links: [{ url: "https://example.com/garden", title: "Example" }],
    obsidianNote: "obsidian://open?file=Test%2FOгород.md",
    order: 1,
    nextTaskId: "t-water",
    closedAt: null,
  }),
  rec({
    id: "p-kitchen",
    title: "Ремонт кухни",
    vision: "",
    icon: "home",
    cover: null,
    sphereIds: [sid(5)],
    year,
    deadline: null,
    status: "active",
    links: [],
    obsidianNote: "",
    order: 2,
    nextTaskId: null,
    closedAt: null,
  }),
  rec({
    id: "p-course",
    title: "Курс акварели",
    vision: "Раз в неделю рисовать с натуры",
    icon: "brush",
    cover: null,
    sphereIds: [sid(6)],
    year,
    deadline: null,
    status: "frozen",
    links: [],
    obsidianNote: "",
    order: 3,
    nextTaskId: null,
    closedAt: null,
  }),
  rec({
    id: "p-book",
    title: "Книга про лес",
    vision: "Дочитать и написать заметки",
    icon: "book",
    cover: null,
    sphereIds: [sid(7)],
    year,
    deadline: null,
    status: "done",
    links: [],
    obsidianNote: "",
    order: 4,
    nextTaskId: null,
    closedAt: stamp,
  }),
  rec({
    id: "p-next",
    title: "Поездка в горы",
    vision: "Лето следующего года",
    icon: "mountain",
    cover: null,
    sphereIds: [sid(6)],
    year: year + 1,
    deadline: null,
    status: "active",
    links: [],
    obsidianNote: "",
    order: 5,
    nextTaskId: null,
    closedAt: null,
  }),
  rec({
    id: "p-old",
    title: "Первый курс кодинга",
    vision: "",
    icon: "laptop",
    cover: null,
    sphereIds: [sid(2)],
    year: year - 1,
    deadline: null,
    status: "done",
    links: [],
    obsidianNote: "",
    order: 6,
    nextTaskId: null,
    closedAt: stamp,
  }),
];

const milestones = [
  rec({
    id: "m-1",
    projectId: "p-garden",
    title: "Купить ящики",
    order: 1,
    achieved: shift(T, -3),
  }),
  rec({
    id: "m-2",
    projectId: "p-garden",
    title: "Посадить рассаду",
    order: 2,
    achieved: shift(T, -1),
  }),
  rec({ id: "m-3", projectId: "p-garden", title: "Первые листья", order: 3, achieved: null }),
  rec({ id: "m-4", projectId: "p-garden", title: "Первый урожай", order: 4, achieved: null }),
  rec({ id: "m-5", projectId: "p-kitchen", title: "Выбрать плитку", order: 1, achieved: null }),
  rec({ id: "m-6", projectId: "p-kitchen", title: "Заказать мебель", order: 2, achieved: null }),
];

let ord = 0;
const task = (id, title, o) =>
  rec(
    Object.assign(
      {
        id,
        title,
        note: "",
        status: "open",
        dayPart: "any",
        date: T,
        order: ++ord,
        sphereIds: [],
        projectId: null,
        rating: null,
        carriedCount: 0,
        firstPlannedDate: o.date === undefined ? T : o.date,
        doneAt: null,
      },
      o,
    ),
  );
const done = { status: "done", doneAt: stamp };
const tasks = [
  task("t-water", "Полить рассаду", {
    dayPart: "morning",
    sphereIds: [sid(5)],
    projectId: "p-garden",
    note: "Сверить полив с https://example.com/garden",
    nowDay: T,
  }),
  task(
    "t-stretch",
    "Зарядка десять минут",
    Object.assign({ dayPart: "morning", sphereIds: [sid(4)] }, done),
  ),
  task("t-bank", "Позвонить в банк", { dayPart: "day", sphereIds: [sid(3)] }),
  task(
    "t-bill",
    "Оплатить счёт за свет",
    Object.assign({ dayPart: "day", sphereIds: [sid(3)] }, done),
  ),
  task("t-friend", "Позвонить другу", { dayPart: "evening", sphereIds: [sid(0)] }),
  task("t-tile", "Выбрать плитку для кухни", {
    dayPart: "evening",
    sphereIds: [sid(5)],
    projectId: "p-kitchen",
  }),
  task("t-shelf", "Разобрать полку", { dayPart: "any", sphereIds: [sid(5)], nowDay: T }),
  task(
    "t-y1",
    "Купить ящики для рассады",
    Object.assign(
      { date: shift(T, -1), dayPart: "day", sphereIds: [sid(5)], projectId: "p-garden" },
      done,
    ),
  ),
  task(
    "t-y2",
    "Сходить в аптеку",
    Object.assign({ date: shift(T, -1), dayPart: "morning", sphereIds: [sid(4)] }, done),
  ),
  task("t-n1", "Записаться к врачу", { date: shift(T, 1), dayPart: "day", sphereIds: [sid(4)] }),
  task("t-n2", "Закупиться на неделю", {
    date: shift(T, 1),
    dayPart: "evening",
    sphereIds: [sid(5)],
  }),
  task("t-n3", "Занятие по акварели", {
    date: shift(T, 2),
    dayPart: "evening",
    sphereIds: [sid(6)],
    projectId: "p-course",
  }),
  task("t-i1", "Идея: лампа для рассады", {
    date: null,
    note: "Сравнить https://example.com/lamps",
    sphereIds: [sid(5)],
    projectId: "p-garden",
    firstPlannedDate: null,
  }),
  task("t-i2", "Подарок маме", { date: null, sphereIds: [sid(0)], firstPlannedDate: null }),
  task("t-i3", "Почитать про компост", { date: null, firstPlannedDate: null }),
];

const timeLogs = [
  {
    id: T.slice(0, 7),
    createdAt: stamp,
    updatedAt: stamp,
    deletedAt: null,
    days: { [T]: { "t-water": 30, "t-bill": 15 }, [shift(T, -1)]: { "t-y1": 45 } },
  },
];
if (shift(T, -1).slice(0, 7) !== T.slice(0, 7))
  timeLogs.push({
    id: shift(T, -1).slice(0, 7),
    createdAt: stamp,
    updatedAt: stamp,
    deletedAt: null,
    days: { [shift(T, -1)]: { "t-y1": 45 } },
  });

const H = (id, title, o) =>
  rec(
    Object.assign(
      {
        id,
        title,
        kind: "yesno",
        dir: "build",
        goal: 1,
        step: null,
        unit: "",
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        dayPart: "any",
        color: "#7B5CFA",
        sphereIds: [],
        projectId: null,
        archived: false,
        order: ++ord,
        startDate: shift(T, -20),
        endDate: null,
      },
      o,
    ),
  );
const habits = [
  H("h-water", "Вода", {
    kind: "count",
    goal: 8,
    step: 1,
    color: "#3CC4E8",
    dayPart: "any",
    sphereIds: [sid(4)],
  }),
  H("h-walk", "Прогулка", {
    kind: "time",
    goal: 30,
    unit: "мин",
    step: 10,
    color: "#4CC38A",
    dayPart: "evening",
    sphereIds: [sid(4)],
  }),
  H("h-stretch", "Растяжка", { dayPart: "morning", color: "#8B6CF0", sphereIds: [sid(4)] }),
  H("h-steps", "Шаги", {
    kind: "amount",
    goal: 8000,
    unit: "шагов",
    step: 1000,
    color: "#F0605A",
    dayPart: "day",
    sphereIds: [sid(4)],
    projectId: "p-garden",
  }),
  H("h-sugar", "Без сладкого", { dir: "quit", color: "#F2B730", dayPart: "day" }),
  H("h-mon", "Только по понедельникам", {
    weekdays: [(((new Date(T + "T12:00").getDay() + 6) % 7) + 1) % 7],
    color: "#F06CA8",
  }),
  H("h-old", "Старая привычка", { archived: true, endDate: shift(T, -5), color: "#4C8DF0" }),
];
const habitMarks = [];
const mark = (h, day, value, slip) =>
  habitMarks.push(rec({ id: h + "_" + day, habitId: h, day, value, slip: !!slip }));
mark("h-water", T, 5);
mark("h-walk", T, 20);
mark("h-stretch", T, 1);
mark("h-steps", T, 3000);
for (let i = 1; i <= 12; i++) {
  const d = shift(T, -i);
  if (i % 4 !== 0) mark("h-water", d, 8);
  else mark("h-water", d, 4);
  if (i % 3 !== 0) mark("h-walk", d, 30);
  if (i % 2 === 0) mark("h-stretch", d, 1);
  if (i % 5 !== 0) mark("h-steps", d, 8200);
  if (i === 1 || i === 6) mark("h-sugar", d, 0, true);
}

const projectNotes = [
  rec({
    id: "n-1",
    projectId: "p-garden",
    date: shift(T, -4),
    text: "Ящики привезли. Земля лёгкая, подойдёт для зелени.",
    photoId: null,
  }),
  rec({
    id: "n-2",
    projectId: "p-garden",
    date: shift(T, -1),
    text: "Посадила рассаду, схема тут: https://example.com/seedlings",
    photoId: "ph-1",
  }),
  rec({
    id: "n-3",
    projectId: "p-garden",
    date: T,
    text: "Заметка в хранилище: obsidian://open?file=Test%2F%D0%9E%D0%B3%D0%BE%D1%80%D0%BE%D0%B4.md",
    photoId: null,
  }),
];
const photos = [rec({ id: "ph-1", data: PHOTO })];

const snapshot = {
  app: "Ursa App",
  schemaVersion: 1,
  exportedAt: new Date().toISOString(),
  settings: {
    id: "main",
    createdAt: stamp,
    updatedAt: stamp,
    deletedAt: null,
    theme: "B",
    groupMode: null,
    showRating: false,
    spheresSetup: true,
    lastExportAt: null,
    schemaVersion: 1,
  },
  data: {
    spheres,
    projects,
    milestones,
    tasks,
    notes: [],
    projectNotes,
    photos,
    habits,
    habitLogs: [],
    habitMarks,
    timeLogs,
    outbox: [],
  },
};
writeFileSync(out, JSON.stringify(snapshot));
console.log(
  "Готово:",
  out,
  "день",
  T,
  "записей:",
  Object.values(snapshot.data).reduce((n, a) => n + a.length, 0),
);
