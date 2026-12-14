// "Идея или баг" (Idea or bug) sheet (P5.14, #202), matching #feedback in app/index.html & app/js/feedback.js.
// Styling uses shared primitives; submission opens a GitHub Issue via a server function.
import { useRouterState } from "@tanstack/react-router";
import { type FormEvent, useId, useRef, useState } from "react";
import { Button } from "~/components/ui/button";
import { Input, Textarea } from "~/components/ui/field";
import { Segmented } from "~/components/ui/segmented";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import { sendFeedbackFn } from "~/data/feedback-fns";
import { screenForPath } from "~/lib/feedback";

type Kind = "bug" | "idea";

export function FeedbackSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const screen = screenForPath(pathname);
  const titleId = useId();
  const textId = useId();
  const titleRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<Kind>("bug");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    const short = title.trim();
    if (!short) {
      titleRef.current?.focus();
      return;
    }

    setSending(true);
    try {
      const result = await sendFeedbackFn({
        data: {
          kind,
          title: short,
          text: text.trim(),
          // Append current section name at the bottom of the submitted issue, matching prototype.
          screen,
        },
      });
      if (!result.ok) {
        if (result.code === "not_configured") {
          toast("Отправка ещё не настроена");
        } else {
          const why = ` (${result.code}${result.status ? ` ${result.status}` : ""})`;
          toast(`Не получилось, текст не потерян${why}`);
          console.error("Отзыв:", result);
        }
        return;
      }
      onOpenChange(false);
      setTitle("");
      setText("");
      setKind("bug");
      toast("Отправлено в GitHub");
    } catch (e) {
      toast("Не получилось, текст не потерян (network)");
      console.error("Отзыв:", e);
    } finally {
      setSending(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Идея или баг">
      <form onSubmit={(e) => void submit(e)}>
        <Segmented
          label="Тип сообщения"
          value={kind}
          onChange={(next) => {
            if (!sending) setKind(next);
          }}
          options={[
            { value: "bug", label: "Баг" },
            { value: "idea", label: "Идея" },
          ]}
        />
        <label className="text-small text-ink2" htmlFor={titleId}>
          Коротко
        </label>
        <Input
          id={titleId}
          ref={titleRef}
          maxLength={120}
          required
          autoComplete="off"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <label className="text-small text-ink2" htmlFor={textId}>
          Подробнее
        </label>
        <Textarea
          id={textId}
          rows={4}
          maxLength={4000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="mt-sp-8">
          <Button type="submit" disabled={sending} aria-busy={sending ? "true" : undefined}>
            {sending ? "Отправляю…" : "Отправить"}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
