// Lightweight Photo of the day sheet (#467): view full-size, attach, replace, or remove.
// Opened from the Today pull-down quick slot, Day notes thumbnail, or re-tapping a selected day circle with a photo.
import { Dialog } from "radix-ui";
import { useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Button, Round } from "~/components/ui/button";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import { useDayPhotoId, useDayPhotoSrc, useSaveDayPhoto } from "~/data/use-day-photos";
import { shrinkCover } from "~/lib/cover";
import { type Day, today } from "~/lib/dates";
import { MAX_DAY_PHOTO_DATA } from "~/lib/day-photos";
import { dayLabel } from "~/lib/format";

export function DayPhotoSheet({
  day,
  onOpenChange,
}: {
  day: Day | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={day !== null} onOpenChange={onOpenChange} title="Photo of the day">
      {day ? <DayPhotoBody key={day} day={day} /> : null}
    </Sheet>
  );
}

function DayPhotoBody({ day }: { day: Day }) {
  const now = today();
  const photoId = useDayPhotoId(day);
  const photoSrc = useDayPhotoSrc(photoId);
  const { savePhoto } = useSaveDayPhoto();
  const [saving, setSaving] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);

  const dateText = day === now ? "Today" : dayLabel(day, now);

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

  const onRemove = async () => {
    if (saving || !photoId) return;
    setSaving(true);
    try {
      const ok = await savePhoto(day, null);
      if (ok) {
        setViewerOpen(false);
        toast("Photo removed");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-slot="dayphoto-sheet" data-day={day}>
      <p data-slot="dayphoto-date">{dateText}</p>

      {photoSrc ? (
        <button
          type="button"
          data-slot="dayphoto-frame"
          aria-label="Open full-size photo"
          onClick={() => setViewerOpen(true)}
        >
          <img src={photoSrc} alt="Photo of the day" />
        </button>
      ) : (
        <div data-slot="dayphoto-empty">
          <Icon name="camera" size={26} />
          <span>{photoId ? "Loading photo…" : "No photo for this day yet"}</span>
        </div>
      )}

      <div data-slot="dayphoto-actions">
        <label
          data-slot="dayphoto-upload"
          data-primary={photoId ? undefined : ""}
          aria-disabled={saving || undefined}
        >
          <Icon name="camera" size={18} />
          <span>{saving ? "Saving…" : photoId ? "Replace photo" : "Choose photo"}</span>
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
        {photoId ? (
          <Button variant="danger" disabled={saving} onClick={() => void onRemove()}>
            Remove
          </Button>
        ) : null}
      </div>

      <Dialog.Root open={viewerOpen && Boolean(photoSrc)} onOpenChange={setViewerOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-10 bg-photo-scrim" />
          <Dialog.Content
            data-slot="project-photo-viewer"
            aria-label="Photo of the day"
            className="fixed inset-0 z-10 grid place-items-center p-sp-7 outline-none"
            onClick={() => setViewerOpen(false)}
          >
            <Round
              size="m"
              data-slot="dayphoto-viewer-close"
              aria-label="Close"
              onClick={(event) => {
                event.stopPropagation();
                setViewerOpen(false);
              }}
            >
              <Icon name="close" size={20} />
            </Round>
            {photoSrc ? (
              <img
                src={photoSrc}
                alt="Photo of the day"
                onClick={(event) => event.stopPropagation()}
              />
            ) : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
