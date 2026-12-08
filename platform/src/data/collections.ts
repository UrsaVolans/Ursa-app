// Коллекции, которые экраны читают и пишут через слой данных.
// Каждая — таблица из П2 и Zod-проверка записи, которая приходит с экрана.
// Новый экран добавляет сюда свою коллекцию (одна строка + проверка полей).
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { settings, spheres } from "~/db/schema";

// Номер записи — как okId в прототипе (app/js/store.js).
export const recordId = z
  .string()
  .regex(/^[A-Za-z0-9_.~:@+-]{1,120}$/)
  .refine((id) => id !== "." && id !== "..");

// Эти поля ставит только сервер: «создано», «изменено», «удалено».
const SERVER_FIELDS = { createdAt: true, updatedAt: true, deletedAt: true } as const;

// Защита от случайно огромного текста; настоящие пределы полей решат экраны.
const text = z.string().max(10_000);

const sphereRecord = createInsertSchema(spheres, {
  id: recordId,
  title: z.string().trim().min(1).max(200),
  // Поле со значением по умолчанию в таблице можно не присылать.
  includes: text.optional(),
  vision: text.optional(),
  color: z.string().max(50),
  icon: z.string().max(100),
  order: z.number().finite().nullable().optional(),
  archived: z.boolean().optional(),
})
  .omit(SERVER_FIELDS)
  .strict();

const settingsRecord = createInsertSchema(settings, {
  id: recordId,
  theme: z.enum(["A", "B", "C"]).optional(),
  groupMode: z.object({ m: z.string(), day: z.string(), at: z.string() }).nullable().optional(),
  showRating: z.boolean().optional(),
  spheresSetup: z.boolean().optional(),
  lastExportAt: z.coerce.date().nullable().optional(),
  schemaVersion: z.number().int().optional(),
})
  .omit(SERVER_FIELDS)
  .strict();

export const collections = {
  spheres: { table: spheres, record: sphereRecord },
  settings: { table: settings, record: settingsRecord },
};

export type CollName = keyof typeof collections;
export const COLL_NAMES = Object.keys(collections) as [CollName, ...CollName[]];

/** Запись, как её отдаёт сервер (с «создано / изменено / удалено»). */
export type Row<C extends CollName> = (typeof collections)[C]["table"]["$inferSelect"];
/** Запись, как её присылает экран: без серверных полей. */
export type Draft<C extends CollName> = z.infer<(typeof collections)[C]["record"]>;
