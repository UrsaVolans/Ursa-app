// Prototype icons 1:1 (P3.2, #188), ported unmodified:
// inner <svg viewBox="0 0 24 24"> markup strings rendered by <Icon> and <PickIcon> (icon.tsx).
// Added Lucide icons (#95) live in lucide.ts with source and license;
// project status "Закрыт" (Closed) — #76.

import { LUCIDE_ICONS, LUCIDE_IN_GROUPS, type LucideIconName } from "./lucide";

/** Sphere icons — also selectable on projects. */
export const SPHERE_ICONS = {
  people:
    '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2c3 .3 5.5 2.7 5.5 5.8"/>',
  heart:
    '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z"/>',
  case: '<rect x="3" y="7.5" width="18" height="12" rx="2.5"/><path d="M8.5 7.5V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5M3 13h18"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.3c-.5-.9-1.6-1.5-2.8-1.5-1.6 0-2.8.9-2.8 2.1 0 2.8 5.8 1.4 5.8 4.2 0 1.2-1.3 2.1-3 2.1-1.3 0-2.4-.6-2.9-1.5M12 6.5v1.3M12 16.2v1.3"/>',
  leaf: '<path d="M5 19c0-8 5.5-13 15-14-1 9.5-6 15-14 15"/><path d="M5 19 13 11"/>',
  home: '<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-4v-6h-5v6h-4A1.5 1.5 0 0 1 4 19z"/>',
  smile:
    '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.2 2.1 1.8 3.5 1.8s2.5-.6 3.5-1.8"/><path d="M9 9.5h.01M15 9.5h.01"/>',
  sprout:
    '<path d="M12 20v-8"/><path d="M12 12c0-4 2.7-6.5 7-6.5 0 4.3-2.8 6.5-7 6.5zM12 14c0-3.3-2.3-5.5-6-5.5 0 3.6 2.4 5.5 6 5.5z"/>',
  star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
  book: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
  paw: '<circle cx="7" cy="10" r="1.8"/><circle cx="10.5" cy="6.5" r="1.8"/><circle cx="14.5" cy="6.5" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M12 11.5c-2.8 0-5 3-5 5.2 0 1.6 1.2 2.3 2.6 2.3 1 0 1.5-.5 2.4-.5s1.4.5 2.4.5c1.4 0 2.6-.7 2.6-2.3 0-2.2-2.2-5.2-5-5.2z"/>',
  brush:
    '<path d="M15 4.5 19.5 9 11 17.5 6.5 13z"/><path d="M6.5 13c-2 0-3 1.5-3 3.2 0 1.5-.5 2.6-1 3.3 2.7.2 6.2-.4 7.5-3"/>',
} as const;

/** Project icons. */
export const PROJECT_ICONS = {
  bed: '<path d="M3 18v-8m0 4h18v4m0-4v-1.5a2.5 2.5 0 0 0-2.5-2.5H11v4"/><circle cx="7" cy="11.5" r="1.5"/>',
  apple:
    '<path d="M12 7.5c-1.5-1-4.5-1-6 1.5s-.5 7 1.5 9.5c1.3 1.6 3 1.5 4.5.7 1.5.8 3.2.9 4.5-.7 2-2.5 3-7 1.5-9.5s-4.5-2.5-6-1.5z"/><path d="M12 7.5c0-2 1-3.5 3-4"/>',
  dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  chat: '<path d="M4 5.5h16v10H9l-5 4z"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-1-3-5-4-5-1.5S10 8 12 8zm0 0c1-3 5-4 5-1.5S14 8 12 8z"/>',
  phone:
    '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1"/>',
  laptop: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M3 19h18"/>',
  chart: '<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3"/>',
  target:
    '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  pen: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M16 7l2 2M14 9l2 2"/>',
  cup: '<path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16"/>',
  music:
    '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  camera: '<path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
  cap: '<path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5V16c3 2.5 8 2.5 11 0v-4.5M21.5 9.5v5"/>',
  bulb: '<path d="M9 18h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0c-.8.6-1.5 1.5-1.5 2.5h-4c0-1-.7-1.9-1.5-2.5z"/>',
  globe:
    '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 3 2.5 14 0 17M12 3.5c-2.5 3-2.5 14 0 17"/>',
  wallet:
    '<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7zM4 7l11-3v3"/><circle cx="16" cy="13.5" r="1"/>',
  card: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  plane: '<path d="M21 3 3 10.5l7 2.5 2.5 7z"/><path d="m10 13 4-4"/>',
  mountain: '<path d="M3 19 9.5 8l4 6.5 2-3L21 19z"/>',
  game: '<rect x="3" y="7.5" width="18" height="10" rx="5"/><path d="M8 10.5v4M6 12.5h4M15.5 11.5h.01M17.5 13.5h.01"/>',
} as const;

/** UI icons: GIC, groupings, project statuses, and markup icons. */
export const UI_ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  chevronUp: '<path d="m6 15 6-6 6 6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  none: '<circle cx="12" cy="12" r="8" stroke-dasharray="3 3.2"/>',
  now: '<path d="M8.5 5.5v13l10-6.5z"/>',
  later: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  edit: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>',
  editBadge: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-2"/>',
  settings:
    '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  inbox:
    '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>',
  viewBig:
    '<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/>',
  viewGrid:
    '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  sort: '<path d="M7 4v16m0 0-3-3m3 3 3-3M13 6h8M13 12h6M13 18h4"/>',
  more: '<circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>',
  moreThin:
    '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  tomorrow:
    '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/><path d="M10 15h5m-2-2 2 2-2 2"/>',
  /* "Когда" (When) section in task sheet (WHEN_IC in prototype) */
  whenToday:
    '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/><circle cx="12" cy="15" r="1.6"/>',
  whenNone: '<rect x="3.5" y="5" width="17" height="15.5" rx="3" stroke-dasharray="3 2.6"/>',
  whenCustom:
    '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17M12 12.5v5M9.5 15h5"/>',
  whenMorning: '<path d="M3 17h18M6.5 17a5.5 5.5 0 0 1 11 0M12 3v5m-2.5-2.5L12 3l2.5 2.5"/>',
  whenDay:
    '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
  whenEvening: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  whenAny: '<circle cx="12" cy="12" r="8" stroke-dasharray="3 3.2"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>',
  upload:
    '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  camera: '<path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  navToday:
    '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/><path d="m9 15 2 2 4-4"/>',
  navProjects: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 15 5-4 4 3 3-2 6 4"/>',
  navSpheres:
    '<circle cx="12" cy="12" r="8" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="9.5 3.07" transform="rotate(-80 12 12)"/>',
  // 2×2 grid — "Меню" (Menu) tab (#332); same icon shape as viewGrid
  navMenu:
    '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  diary:
    '<path d="M6 4h11a1 1 0 0 1 1 1v15H7a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1z"/><path d="M5 18a2 2 0 0 1 2-2h11M10 4v6l2-1.5 2 1.5V4"/>',
  feedback:
    '<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><circle cx="6" cy="18" r="3"/><path d="M6 9v6M9 6h6a3 3 0 0 1 3 3v6"/>',
  minus: '<path d="M6 12h12"/>',
  // Timer (Variant 2): start, pause, and stop
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  pause: '<path d="M9 5.5v13M15 5.5v13"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>',
  // Task note icon (Variant 2, option B) — sticky-note from Lucide (ISC, see lucide.ts)
  note: '<path d="M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z"/><path d="M15 3v5a1 1 0 0 0 1 1h5"/>',
  timer: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2 1.5M10 3h4"/>',
  checks: '<path d="m3 13 4 4 8-9M11 16l1 1 8-9"/>',
  repeat: '<path d="M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3"/>',
  linkObsidian:
    '<path d="M5 4.5h11a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z"/><path d="M8 4.5V20M11 9h5M11 13h5"/>',
  linkWeb:
    '<circle cx="12" cy="12" r="8.5"/><path d="M3.8 9h16.4M3.8 15h16.4M12 3.5c2.2 2.3 3.3 5.1 3.3 8.5S14.2 18.2 12 20.5C9.8 18.2 8.7 15.4 8.7 12S9.8 5.8 12 3.5z"/>',
  modeParts:
    '<path d="M3 16.5h18"/><path d="M6.5 16.5a5.5 5.5 0 0 1 11 0"/><path d="M6 20h12" opacity=".5"/>',
  modeSpheres:
    '<circle cx="12" cy="12" r="8" stroke-width="2.2" stroke-dasharray="9.5 3.07" transform="rotate(-80 12 12)"/>',
  modeProjects:
    '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 15 5-4 4 3 3-2 6 4"/>',
  modeNow:
    '<rect x="4" y="4" width="16" height="7" rx="2.5"/><path d="M6.5 16h11" opacity=".5"/><path d="M8 19.5h8" opacity=".3"/>',
  // Timeline (#473): a vertical thread with three nodes and their ticks
  modeTimeline:
    '<path d="M8 3v18" opacity=".5"/><circle cx="8" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="8" cy="18" r="2"/><path d="M13 6h7M13 12h7M13 18h4" opacity=".5"/>',
  statusActive:
    '<circle cx="12" cy="12" r="8.5" opacity=".45"/><path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5"/>',
  statusFrozen:
    '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
  statusDone: '<path d="m5 12 5 5 9-10"/>',
  // "Закрыт" (Closed, #76): half-filled circle indicating work started but not completed.
  statusClosed:
    '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 0 0 17z" fill="currentColor"/>',
  statusCancelled: '<circle cx="12" cy="12" r="8.5"/><path d="m6 18 12-12"/>',
} as const;

/** Icons rendered with solid fill instead of stroke. */
export const FILLED: ReadonlySet<string> = new Set(["more"]);

/** Pull-to-refresh spinner (#ptr): eight rays. */
export const SPINNER_ICON =
  '<line x1="12" y1="3" x2="12" y2="7.5" transform="rotate(0 12 12)"/><line x1="12" y1="3" x2="12" y2="7.5" transform="rotate(45 12 12)"/><line x1="12" y1="3" x2="12" y2="7.5" transform="rotate(90 12 12)"/><line x1="12" y1="3" x2="12" y2="7.5" transform="rotate(135 12 12)"/><line x1="12" y1="3" x2="12" y2="7.5" transform="rotate(180 12 12)"/><line x1="12" y1="3" x2="12" y2="7.5" transform="rotate(225 12 12)"/><line x1="12" y1="3" x2="12" y2="7.5" transform="rotate(270 12 12)"/><line x1="12" y1="3" x2="12" y2="7.5" transform="rotate(315 12 12)"/>';

export type SphereIconName = keyof typeof SPHERE_ICONS;
export type ProjectIconName = keyof typeof PROJECT_ICONS;
/** Sphere or project icon key stored in the record `icon` field. */
export type PickIconName = SphereIconName | ProjectIconName | LucideIconName;
export type UiIconName = keyof typeof UI_ICONS;

/** Prototype icon groups — kept verbatim and verified by test. */
export const PROTO_ICON_GROUPS: readonly (readonly [string, readonly PickIconName[]])[] = [
  ["Health", ["leaf", "heart", "bed", "apple", "dumbbell", "moon"]],
  ["People", ["people", "smile", "chat", "gift", "phone", "paw"]],
  ["Work", ["case", "laptop", "chart", "target", "pen", "star"]],
  ["Home", ["home", "sprout", "key", "cup"]],
  ["Creativity", ["brush", "music", "camera", "video"]],
  ["Study", ["book", "cap", "bulb", "globe"]],
  ["Money", ["coin", "wallet", "card"]],
  ["Leisure", ["sun", "plane", "mountain", "game"]],
];

export { LUCIDE_ICONS };

/**
 * Icon groups in the "Выбор иконки" (Choose icon) sheet for projects and spheres (#95):
 * prototype icons followed by Lucide icons in matching groups; old keys stay intact.
 */
export const ICON_GROUPS: readonly (readonly [string, readonly PickIconName[]])[] =
  PROTO_ICON_GROUPS.map(([group, keys]) => [group, [...keys, ...(LUCIDE_IN_GROUPS[group] ?? [])]]);
