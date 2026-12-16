// Server functions for Photo of the day (#467): lazy image fetch by photo ID and transactional save/remove.
import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { recordId } from "~/data/collections";
import { isDay } from "~/lib/dates";
import { MAX_DAY_PHOTO_DATA } from "~/lib/day-photos";
import { getDayPhoto, saveDayPhoto } from "~/server/day-photos";

const shortErrors = createMiddleware({ type: "function" }).server(async ({ next }) => {
  try {
    return await next();
  } catch (e) {
    if (e instanceof z.ZodError) throw new Error("invalid");
    console.error("day-photos:", e);
    throw new Error("server_error");
  }
});

const daySchema = z.string().refine(isDay, "Invalid day");
const photoData = z
  .string()
  .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/)
  .max(MAX_DAY_PHOTO_DATA);

export const getDayPhotoFn = createServerFn({ method: "GET" })
  .middleware([shortErrors])
  .validator(z.object({ id: recordId }).strict())
  .handler(({ data }) => getDayPhoto(data.id));

export const saveDayPhotoFn = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .validator(
    z
      .object({
        day: daySchema,
        photo: z.object({ id: recordId, data: photoData }).strict().nullable(),
      })
      .strict(),
  )
  .handler(({ data }) => saveDayPhoto(data.day, data.photo));
