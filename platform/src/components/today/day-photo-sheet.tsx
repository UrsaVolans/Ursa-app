// Photo of the day (#467, #656): the one photo of a day, opened from the day summary. The only
// place where it is added, replaced or removed. Look: styles/today.css.
import { useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Button } from "~/components/ui/button";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import { useDayPhotoId, useDayPhotoSrc, useSaveDayPhoto } from "~/data/use-day-photos";
import { shrinkCover } from "~/lib/cover";
import type { Day } from "~/lib/dates";
import { MAX_DAY_PHOTO_DATA } from "~/lib/day-photos";
import { dayDateLine } from "~/lib/format";

export function DayPhotoSheet({
  day,
  onOpenChange,
}: {
  day: Day | null;
  onOpenChange: (open: boolean) => void;
}) {
  // The content stays while the sheet slides away
  const [shown, setShown] = useState(day);
  if (day && day !== shown) setShown(day);

  return (
    <Sheet open={day !== null} onOpenChange={onOpenChange} title="Photo of the day">
      {shown ? <DayPhotoBody key={shown} day={shown} onClose={() => onOpenChange(false)} /> : null}
    </Sheet>
  );
}

function DayPhotoBody({ day, onClose }: { day: Day; onClose: () => void }) {
  const photoId = useDayPhotoId(day);
  const photoSrc = useDayPhotoSrc(photoId);
  const { savePhoto } = useSaveDayPhoto();
  const [saving, setSaving] = useState(false);

  const onFile = async (file: File | undefined) => {
    if (!file || saving) return;
    setSaving(true);
    try {
      const data = await shrinkCover(file);
      if (data.length > MAX_DAY_PHOTO_DATA) throw new Error("large-photo");
      const ok = await savePhoto(day, data);
      if (ok) toast("Photo saved");
    } catch (error) {
      console.error("day-photo:", error instanceof Error ? error.message : "read");
      toast("Could not compress photo");
    } finally {
      setSaving(false);
    }
  };

  // The sheet closes at once; "Undo" saves the same picture again
  const onRemove = async () => {
    if (saving || !photoSrc) return;
    setSaving(true);
    onClose();
    if (await savePhoto(day, null)) {
      toast("Photo removed", {
        action: { label: "Undo", run: () => void savePhoto(day, photoSrc) },
      });
    }
    setSaving(false);
  };

  const picker = (label: string) => (
    <Button asChild variant="ghost">
      <label data-upload="" aria-disabled={saving || undefined}>
        <Icon name="camera" size={18} />
        <span>{saving ? "Saving…" : label}</span>
        <input
          type="file"
          accept="image/*"
          disabled={saving}
          aria-label="Upload photo of the day"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            void onFile(file);
          }}
        />
      </label>
    </Button>
  );

  return (
    <div data-slot="dayphoto-sheet" data-day={day}>
      {photoId ? (
        <>
          <div data-slot="dayphoto-frame">
            {photoSrc ? (
              <img src={photoSrc} alt="Photo of the day" />
            ) : (
              <p role="status">Loading photo…</p>
            )}
          </div>
          <div data-slot="dayphoto-actions">
            {picker("Replace photo")}
            <Button
              variant="ghost"
              data-danger=""
              disabled={saving || !photoSrc}
              onClick={() => void onRemove()}
            >
              Remove
            </Button>
          </div>
        </>
      ) : (
        <>
          <p data-slot="dayphoto-text">
            One photo for {dayDateLine(day)}. It is shown in the day circle and the day summary.
          </p>
          {picker("Choose photo")}
        </>
      )}
    </div>
  );
}
