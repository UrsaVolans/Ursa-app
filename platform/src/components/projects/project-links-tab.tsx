// "Links" of a project: rows, and the sheet of one link.
// Target: docs/design-reference.md, "Project links". Look: styles/project-screen.css.
import { useId, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Button } from "~/components/ui/button";
import { Field, Input } from "~/components/ui/field";
import { FormHead, SheetBody, SheetFrame } from "~/components/ui/sheet";
import { SaveErrorStrip } from "~/components/ui/state";
import { toast } from "~/components/ui/toast";
import { useSheetSave } from "~/components/ui/use-sheet-save";
import type { ProjectLink } from "~/data/collections";
import { linkDefaultTitle, linkParse, linkSite } from "~/lib/links";

/** index null: a new link */
export type LinkSheetTarget = null | { index: number | null };

export function ProjectLinksTab({
  links,
  onNew,
  onEdit,
}: {
  links: ProjectLink[];
  onNew: () => void;
  onEdit: (index: number) => void;
}) {
  if (!links.length)
    return (
      <div data-slot="pj-empty">
        <p>No links yet</p>
        <small>Save a pattern, video or reference for this project.</small>
        <Button variant="ghost" onClick={onNew}>
          + Link
        </Button>
      </div>
    );
  return (
    <ul data-slot="pl-list">
      {links.map((link, index) => (
        <li key={`${link.url}-${index}`} data-slot="pl-row">
          <a
            href={link.url}
            {...(link.url.startsWith("obsidian:")
              ? { rel: "noopener" }
              : { target: "_blank", rel: "noopener noreferrer" })}
          >
            <Icon name="link" size={17} stroke={1.9} />
            <span>
              <b>{link.title || linkSite(link.url)}</b>
              <small>{linkSite(link.url)} ↗</small>
            </span>
          </a>
          <button type="button" onClick={() => onEdit(index)}>
            Edit
          </button>
        </li>
      ))}
    </ul>
  );
}

type Draft = { address: string; name: string };

/** Changes left by a pull down or a tap outside */
const drafts = new Map<string, Draft>();

export function LinkSheet({
  target,
  projectId,
  links,
  onChange,
  onClose,
}: {
  target: LinkSheetTarget;
  projectId: string;
  links: ProjectLink[];
  /** false: nothing was saved */
  onChange: (links: ProjectLink[], silent?: boolean) => Promise<boolean>;
  onClose: () => void;
}) {
  const [shown, setShown] = useState<{ target: LinkSheetTarget; n: number }>({
    target: null,
    n: 0,
  });
  if (target && target !== shown.target) setShown({ target, n: shown.n + 1 });

  return (
    <SheetFrame open={target !== null} onOpenChange={(open) => !open && onClose()} split>
      {shown.target ? (
        <LinkForm
          key={shown.n}
          index={shown.target.index}
          projectId={projectId}
          links={links}
          onChange={onChange}
          onClose={onClose}
        />
      ) : null}
    </SheetFrame>
  );
}

function LinkForm({
  index,
  projectId,
  links,
  onChange,
  onClose,
}: {
  index: number | null;
  projectId: string;
  links: ProjectLink[];
  onChange: (links: ProjectLink[], silent?: boolean) => Promise<boolean>;
  onClose: () => void;
}) {
  const link = index === null ? null : (links[index] ?? null);
  const key = `${projectId}:${link?.url ?? "new"}`;
  const [form, setForm] = useState<Draft>(() => {
    const saved = drafts.get(key);
    if (saved) return saved;
    const url = link && linkParse(link.url);
    // A name that only repeats the address is left empty, so it follows the address
    const given = url && link.title !== linkDefaultTitle(url) ? link.title : "";
    return { address: link?.url ?? "", name: given };
  });
  const [invalid, setInvalid] = useState(false);
  const sheetSave = useSheetSave();
  const errorId = useId();
  const change = (patch: Partial<Draft>) => {
    const next = { ...form, ...patch };
    drafts.set(key, next);
    setForm(next);
  };
  const close = () => {
    drafts.delete(key);
    onClose();
  };

  const save = async () => {
    if (!form.address.trim() || sheetSave.busy) return;
    const url = linkParse(form.address);
    if (!url) return setInvalid(true);
    const row = { url: url.href, title: form.name.trim() || linkDefaultTitle(url) };
    const next = link ? links.map((l, i) => (i === index ? row : l)) : [...links, row];
    if (!(await sheetSave.run(() => onChange(next, true)))) return;
    toast(link ? "Link updated" : "Link added");
    close();
  };

  const remove = async () => {
    if (sheetSave.busy) return;
    if (
      !(await sheetSave.run(() =>
        onChange(
          links.filter((_, i) => i !== index),
          true,
        ),
      ))
    )
      return;
    toast("Link removed", { action: { label: "Undo", run: () => void onChange(links, false) } });
    close();
  };

  return (
    <>
      <FormHead
        title={link ? "Link" : "New link"}
        onCancel={close}
        onSave={() => void save()}
        disabled={!form.address.trim() || sheetSave.busy}
      />
      <SheetBody>
        {sheetSave.failed ? <SaveErrorStrip /> : null}
        <form
          data-slot="pl-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <Field label="Web address">
            <Input
              type="url"
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              maxLength={2048}
              value={form.address}
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? errorId : undefined}
              onChange={(e) => {
                setInvalid(false);
                change({ address: e.target.value });
              }}
            />
          </Field>
          {invalid ? (
            <p data-slot="pl-error" id={errorId} role="alert">
              Enter an http:// or https:// address.
            </p>
          ) : null}
          <Field label="Name">
            <Input
              maxLength={120}
              autoComplete="off"
              placeholder="Optional — defaults to website"
              value={form.name}
              onChange={(e) => change({ name: e.target.value })}
            />
          </Field>
          <button type="submit" hidden />
          {link ? (
            <button type="button" data-slot="pn-delete" onClick={() => void remove()}>
              Remove link
            </button>
          ) : null}
        </form>
      </SheetBody>
    </>
  );
}
