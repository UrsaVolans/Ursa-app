// Server function for the "Идея или баг" (Idea or bug) feedback sheet (P5.14, #202).
// Input is validated on server (Zod inside sendFeedback); only short status codes cross the wire.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { sendFeedback } from "~/server/feedback";

export const sendFeedbackFn = createServerFn({ method: "POST" })
  .validator(z.unknown())
  .handler(({ data }) => sendFeedback(data));
