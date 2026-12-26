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
  read: '<path d="M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13c-3-.5-6 0-8 1.5Zm0 0v13"/>',
  paw: '<circle cx="7" cy="10" r="1.8"/><circle cx="10.5" cy="6.5" r="1.8"/><circle cx="14.5" cy="6.5" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M12 11.5c-2.8 0-5 3-5 5.2 0 1.6 1.2 2.3 2.6 2.3 1 0 1.5-.5 2.4-.5s1.4.5 2.4.5c1.4 0 2.6-.7 2.6-2.3 0-2.2-2.2-5.2-5-5.2z"/>',
  brush:
    '<path d="M15 4.5 19.5 9 11 17.5 6.5 13z"/><path d="M6.5 13c-2 0-3 1.5-3 3.2 0 1.5-.5 2.6-1 3.3 2.7.2 6.2-.4 7.5-3"/>',
} as const;

/** The ten pictograms of the spheres (#553): their own keys, so icons of projects keep their drawings. */
export const SPHERE_PICTOGRAMS = {
  pulse: '<path d="M3 12h4l2.2-5.5 4.2 11 2.4-5.5H21"/>',
  house:
    '<path d="M3.5 11.2 12 4.5l8.5 6.7"/><path d="M6 9.5V19.5h12V9.5"/><path d="M10 19.5v-5h4v5"/>',
  family:
    '<circle cx="8.5" cy="7.5" r="2.5"/><path d="M4 18.5c0-2.8 2-4.8 4.5-4.8s4.5 2 4.5 4.8"/><circle cx="16.5" cy="10.2" r="2"/><path d="M13.5 18.5c.2-2.1 1.4-3.5 3-3.5s3 1.4 3 3.5"/>',
  fourRays:
    '<path d="M12 3.5c.6 4.8 3.7 7.9 8.5 8.5-4.8.6-7.9 3.7-8.5 8.5-.6-4.8-3.7-7.9-8.5-8.5 4.8-.6 7.9-3.7 8.5-8.5Z"/>',
  seedling:
    '<path d="M12 20V10"/><path d="M12 13.5c0-4 2.8-7 7-7 0 4.2-3 7-7 7Z"/><path d="M12 11c0-3.2-2.2-5.5-5.5-5.5 0 3.3 2.3 5.5 5.5 5.5Z"/><path d="M8.5 20h7"/>',
  briefcase:
    '<rect x="3.5" y="8" width="17" height="11.5" rx="2.5"/><path d="M9 8V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v2"/><path d="M3.5 13h17"/>',
  crescent: '<path d="M18.8 14.8A7.5 7.5 0 0 1 9.2 5.2a7.5 7.5 0 1 0 9.6 9.6Z"/>',
  coins:
    '<ellipse cx="12" cy="6.8" rx="6.5" ry="2.6"/><path d="M5.5 6.8v10.4c0 1.4 2.9 2.6 6.5 2.6s6.5-1.2 6.5-2.6V6.8"/><path d="M5.5 12c0 1.4 2.9 2.6 6.5 2.6s6.5-1.2 6.5-2.6"/>',
  rings: '<circle cx="9.2" cy="12" r="5"/><circle cx="14.8" cy="12" r="5"/>',
  paperPlane:
    '<path d="M3.5 11.4 20.5 4.5l-5.2 15.5-3.4-6-8.4-2.6Z"/><path d="M11.9 14 20.5 4.5"/>',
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
  // Drawn for the habit form
  walk: '<path d="M13 4a1.5 1.5 0 1 0 0-.01M9 21l2-6 3 3v3M7 12l3-4 4 1 2 3 3 1M10 8l1 7"/>',
  phoneOff: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2M3 4l18 16"/>',
} as const;

/** UI icons: GIC, groupings, project statuses, and markup icons. */
export const UI_ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  filter: '<path d="M3 5h18M6 12h12M10 19h4"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  chevronUp: '<path d="m6 15 6-6 6 6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>',
  menuHabits: '<path d="M20 10a8 8 0 1 0-1 6M20 4v6h-6M8 12l3 3 5-6"/>',
  menuIdeas:
    '<path d="M9 18h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0c-.8.6-1.5 1.5-1.5 2.5h-4c0-1-.7-1.9-1.5-2.5z"/>',
  menuInbox: '<path d="M3 13l3-9h12l3 9v7H3zM3 13h5l2 3h4l2-3h5"/>',
  menuFeedback: '<path d="M4 4h16v13H9l-5 4zM12 7v4m0 3v.2"/>',
  menuNotes: '<path d="M5 3h14v13l-5 5H5zM14 21v-5h5M9 8h6M9 12h4"/>',
  warn: '<path d="M12 4 21 19.5H3ZM12 10v4.5M12 17.2v.1"/>',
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
  // Inbox in the Today header
  tray: '<path d="M3 13 7 5h10l4 8v6H3z M3 13h5l2 3h4l2-3h5"/>',
  viewBig:
    '<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/>',
  viewGrid:
    '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  more: '<circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>',
  moreThin:
    '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  calendar: '<path d="M4 6h16v14H4ZM4 10h16M8 3v5M16 3v5"/>',
  // Lucide arrow-left-right
  swap: '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
  // Lucide clock (ISC, see lucide.ts)
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  archive: '<path d="M4 5h16v4H4zM6 9v10h12V9M10 13h4"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>',
  camera: '<path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  navToday:
    '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/><path d="m9 15 2 2 4-4"/>',
  navProjects: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 15 5-4 4 3 3-2 6 4"/>',
  diary:
    '<path d="M6 4h11a1 1 0 0 1 1 1v15H7a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1z"/><path d="M5 18a2 2 0 0 1 2-2h11M10 4v6l2-1.5 2 1.5V4"/>',
  feedback:
    '<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><circle cx="6" cy="18" r="3"/><path d="M6 9v6M9 6h6a3 3 0 0 1 3 3v6"/>',
  minus: '<path d="M6 12h12"/>',
  // No connection — cloud-off from Lucide (ISC, see lucide.ts)
  cloudOff:
    '<path d="M10.94 5.274A7 7 0 0 1 15.71 10h1.79a4.5 4.5 0 0 1 4.222 6.057"/><path d="M18.796 18.81A4.5 4.5 0 0 1 17.5 19H9A7 7 0 0 1 5.79 5.78"/><path d="m2 2 20 20"/>',
  // Timer (Variant 2): start, pause, and stop
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor"/>',
  // Note of a task
  note: '<path d="M5 4h14v10l-5 6H5ZM14 20v-6h5M8.5 8.5h7M8.5 12h3"/>',
  // Six dots: a row that can be dragged
  grip: '<circle cx="8" cy="5" r="1.7"/><circle cx="16" cy="5" r="1.7"/><circle cx="8" cy="12" r="1.7"/><circle cx="16" cy="12" r="1.7"/><circle cx="8" cy="19" r="1.7"/><circle cx="16" cy="19" r="1.7"/>',
  timer: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2 1.5M10 3h4"/>',
  checks: '<path d="m3 13 4 4 8-9M11 16l1 1 8-9"/>',
  repeat: '<path d="M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3"/>',
  linkObsidian:
    '<path d="M5 4.5h11a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z"/><path d="M8 4.5V20M11 9h5M11 13h5"/>',
  // A link of a project
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  // The focus star of a project
  spark: '<path d="M12 3Q12.7 11.3 21 12Q12.7 12.7 12 21Q11.3 12.7 3 12Q11.3 11.3 12 3Z"/>',
  linkWeb:
    '<circle cx="12" cy="12" r="8.5"/><path d="M3.8 9h16.4M3.8 15h16.4M12 3.5c2.2 2.3 3.3 5.1 3.3 8.5S14.2 18.2 12 20.5C9.8 18.2 8.7 15.4 8.7 12S9.8 5.8 12 3.5z"/>',
  modeParts: '<path d="M3 17h18M6 14a6 6 0 0 1 12 0M12 3v2M4 6l1 1M20 6l-1 1"/>',
  modeSpheres: '<path d="M12 6a3 3 0 1 0 .1 0M6 14a3 3 0 1 0 .1 0M18 14a3 3 0 1 0 .1 0"/>',
  modeProjects: '<path d="M3 6h7l2 2h9v12H3Z"/>',
  modeNow: '<path d="M4 5h16M4 12h10M4 19h6"/>',
  // Timeline (#473): a vertical thread with three entries
  modeTimeline: '<path d="M5 3v18M10 6h10M10 12h7M10 18h10"/>',
  statusActive:
    '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
  statusFrozen: '<path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9 4.9 19.1"/>',
  statusDone: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>',
  // Half-filled ring: ended with the work started but not completed (#76)
  statusClosed:
    '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
  statusCancelled: '<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  photo:
    '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="m5 18 5-5 3 3 2.5-2.5L20 17"/>',
} as const;

/** Icons rendered with solid fill instead of stroke. */
export const FILLED: ReadonlySet<string> = new Set(["more", "grip"]);

export type SphereIconName = keyof typeof SPHERE_ICONS;
export type SpherePictogramName = keyof typeof SPHERE_PICTOGRAMS;
export type ProjectIconName = keyof typeof PROJECT_ICONS;
/** Sphere or project icon key stored in the record `icon` field. */
export type PickIconName = SphereIconName | SpherePictogramName | ProjectIconName | LucideIconName;
export type UiIconName = keyof typeof UI_ICONS;

/** Prototype icon groups — kept verbatim and verified by test. */
export const PROTO_ICON_GROUPS: readonly (readonly [string, readonly PickIconName[]])[] = [
  ["Health", ["leaf", "heart", "bed", "apple", "dumbbell", "moon", "walk", "phoneOff"]],
  ["People", ["people", "smile", "chat", "gift", "phone", "paw"]],
  ["Work", ["case", "laptop", "chart", "target", "pen", "star"]],
  ["Home", ["home", "sprout", "key", "cup"]],
  ["Creativity", ["brush", "music", "camera", "video"]],
  ["Study", ["book", "read", "cap", "bulb", "globe"]],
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
