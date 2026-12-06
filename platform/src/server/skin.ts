import { eq } from "drizzle-orm";
import { appDb } from "~/db/client";
import { settings } from "~/db/schema";
import { DEFAULT_SKIN, type Skin, isSkin } from "~/lib/skin";

/** Тема из настроек; нет настроек или база не ответила — тема по умолчанию. */
export async function readSkin(): Promise<Skin> {
  try {
    const [row] = await appDb()
      .select({ theme: settings.theme })
      .from(settings)
      .where(eq(settings.id, "main"))
      .limit(1);
    return isSkin(row?.theme) ? row.theme : DEFAULT_SKIN;
  } catch (e) {
    console.error("Тема: не прочиталась из настроек", e);
    return DEFAULT_SKIN;
  }
}
