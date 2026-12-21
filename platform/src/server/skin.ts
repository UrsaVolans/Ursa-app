import { eq } from "drizzle-orm";
import { appDb } from "~/db/client";
import { settings } from "~/db/schema";
import { DEFAULT_SKIN, type Skin, resolveSkin } from "~/lib/skin";

/** Theme from settings; legacy values (A–D) and missing rows resolve to Frosted Light ("frosted"). */
export async function readSkin(): Promise<Skin> {
  try {
    const [row] = await appDb()
      .select({ theme: settings.theme })
      .from(settings)
      .where(eq(settings.id, "main"))
      .limit(1);
    return resolveSkin(row?.theme);
  } catch (e) {
    console.error("Theme: failed to read from settings", e);
    return DEFAULT_SKIN;
  }
}
