// Links inside project settings — app/js/project-links.js (#59, #82).
import { useEffect, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/ui/menu";
import { toast } from "~/components/ui/toast";
import type { ProjectLink } from "~/data/collections";
import { linkAutoTitle, linkParse } from "~/lib/links";
import { Round } from "~/components/ui/button";

export function linksCopy(links: ProjectLink[] | null | undefined): ProjectLink[] {
  if (!Array.isArray(links)) return [];
  return links
    .map((link) => {
      const url = linkParse(link?.url);
      if (!url) return null;
      return {
        url: url.href,
        title: String(link.title || "").trim() || linkAutoTitle(url),
      };
    })
    .filter(Boolean) as ProjectLink[];
}

export function ProjectLinksEditor({
  links,
  onChange,
}: {
  links: ProjectLink[];
  onChange: (links: ProjectLink[]) => void;
}) {
  const [editing, setEditing] = useState<{ index: number | null; title?: string } | null>(null);

  return (
    <>
      <div data-slot="pe-links">
        {links.map((link, index) =>
          editing && editing.index === index ? (
            <LinkEditor
              key={`edit-${index}`}
              initial={editing.title ?? link.title}
              placeholder="Имя ссылки"
              maxLength={120}
              onCancel={() => setEditing(null)}
              onSave={(value) => {
                if (value) {
                  const next = links.slice();
                  next[index] = { ...link, title: value };
                  onChange(next);
                }
                setEditing(null);
              }}
            />
          ) : (
            <div key={`${link.url}-${index}`} data-slot="plink-row">
              <a
                data-slot="chip"
                href={link.url}
                {...(link.url.startsWith("obsidian:")
                  ? { rel: "noopener" }
                  : { target: "_blank", rel: "noopener noreferrer" })}
                aria-label={`Открыть ссылку «${link.title}»`}
              >
                <Icon
                  name={link.url.startsWith("obsidian:") ? "linkObsidian" : "linkWeb"}
                  size={18}
                  stroke={1.8}
                />
                <span>{link.title}</span>
              </a>
              <Menu>
                <MenuTrigger asChild>
                  <Round
                    className="size-ms-more bg-transparent text-ink3 shadow-none"
                    aria-label={`Действия со ссылкой «${link.title}»`}
                  >
                    <Icon name="moreThin" size={20} stroke={2} />
                  </Round>
                </MenuTrigger>
                <MenuContent label="Ссылка" size="s" align="end">
                  <MenuItem onSelect={() => setEditing({ index, title: link.title })}>
                    Переименовать
                  </MenuItem>
                  <MenuItem danger onSelect={() => onChange(links.filter((_, i) => i !== index))}>
                    Удалить
                  </MenuItem>
                </MenuContent>
              </Menu>
            </div>
          ),
        )}
        {editing && editing.index === null ? (
          <LinkEditor
            initial=""
            placeholder="Адрес ссылки"
            maxLength={2048}
            url
            onCancel={() => setEditing(null)}
            onSave={(value) => {
              if (!value) {
                setEditing(null);
                return;
              }
              const url = linkParse(value);
              if (!url) {
                toast("Нужна ссылка http(s) или obsidian://");
                return;
              }
              onChange([...links, { url: url.href, title: linkAutoTitle(url) }]);
              setEditing(null);
            }}
          />
        ) : null}
      </div>
      {!editing || editing.index !== null ? (
        <button
          type="button"
          data-slot="add"
          className="flex min-h-btn-l w-full items-center gap-sp-6 rounded-card px-sp-7 py-sp-3 text-body text-ink3"
          onClick={() => setEditing({ index: null })}
        >
          <Icon name="plus" size={19} stroke={2.2} className="text-line" />
          Добавить ссылку
        </button>
      ) : null}
    </>
  );
}

function LinkEditor({
  initial,
  placeholder,
  maxLength,
  url,
  onSave,
  onCancel,
}: {
  initial: string;
  placeholder: string;
  maxLength: number;
  url?: boolean;
  onSave: (value: string) => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => {
    ref.current?.focus();
  }, []);

  const finish = (value: string) => {
    if (done.current) return;
    done.current = true;
    onSave(value.trim());
  };

  return (
    <div className="rounded-md bg-gray-soft">
      <input
        ref={ref}
        className="w-full border-0 bg-transparent p-sp-7 text-input outline-none"
        defaultValue={initial}
        placeholder={placeholder}
        aria-label={placeholder}
        maxLength={maxLength}
        autoComplete="off"
        type={url ? "url" : "text"}
        inputMode={url ? "url" : undefined}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
          }
          if (e.key === "Escape") {
            e.preventDefault();
            done.current = true;
            onCancel();
          }
        }}
        onBlur={(e) => finish(e.target.value)}
      />
    </div>
  );
}
