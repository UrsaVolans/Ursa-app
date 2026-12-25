// "Idea or bug" sheet (#661), opened from Menu. Submission opens a GitHub Issue on the server.
// A failed send keeps the sheet open with its text and never shows a code.
// Target: docs/design-reference.md, "Idea or bug"; styles in settings.css.
import { useRouterState } from "@tanstack/react-router";
import { useId, useState } from "react";
import { GrowText, Input } from "~/components/ui/field";
import { Segmented } from "~/components/ui/segmented";
import { FormHead, SheetBody, SheetFrame } from "~/components/ui/sheet";
import { SaveErrorStrip } from "~/components/ui/state";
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
  const [kind, setKind] = useState<Kind>("bug");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const ready = Boolean(title.trim()) && !sending;

  async function submit() {
    if (!ready) return;
    setSending(true);
    setFailed(false);
    try {
      const result = await sendFeedbackFn({
        data: { kind, title: title.trim(), text: text.trim(), screen },
      });
      if (!result.ok) {
        console.error("Feedback:", result);
        setFailed(true);
        return;
      }
      onOpenChange(false);
      setTitle("");
      setText("");
      setKind("bug");
      toast("Sent");
    } catch (e) {
      console.error("Feedback:", e);
      setFailed(true);
    } finally {
      setSending(false);
    }
  }

  return (
    <SheetFrame
      open={open}
      onOpenChange={(next) => {
        if (!next) setFailed(false);
        onOpenChange(next);
      }}
      split
    >
      <FormHead
        local
        title="Idea or bug"
        save="Send"
        disabled={!ready}
        onSave={() => void submit()}
      />
      <SheetBody data-idea="">
        {failed ? <SaveErrorStrip text="Not sent. Tap Send to try again." /> : null}
        <Segmented
          label="Message type"
          value={kind}
          onChange={(next) => {
            if (!sending) setKind(next);
          }}
          options={[
            { value: "bug", label: "Bug" },
            { value: "idea", label: "Idea" },
          ]}
        />
        <label htmlFor={titleId}>Briefly</label>
        <Input
          id={titleId}
          maxLength={120}
          autoComplete="off"
          placeholder="One line"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void submit();
          }}
        />
        <label htmlFor={textId}>Details</label>
        <GrowText
          id={textId}
          maxLength={4000}
          placeholder="What happened, or what would help"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <p>
          It goes to GitHub Issues, where anyone can read it. Only the name of the screen is added.
        </p>
      </SheetBody>
    </SheetFrame>
  );
}
