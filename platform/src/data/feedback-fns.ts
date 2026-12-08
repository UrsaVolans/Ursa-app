// Серверная функция отзыва «Идея или баг» (П5.14, #202).
// Вход проверяет сервер (Zod внутри sendFeedback), наружу — только короткий код.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { sendFeedback } from "~/server/feedback";

export const sendFeedbackFn = createServerFn({ method: "POST" })
  .validator(z.unknown())
  .handler(({ data }) => sendFeedback(data));
