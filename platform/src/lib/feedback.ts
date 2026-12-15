// Current screen label included in feedback reports — matches .view aria-label in prototype.
export function screenForPath(pathname: string): string {
  if (pathname === "/") return "Сегодня";
  if (pathname === "/projects" || pathname === "/projects/") return "Проекты";
  if (pathname.startsWith("/projects/")) return "Проект";
  if (pathname === "/spheres" || pathname === "/spheres/") return "Сферы";
  if (pathname === "/menu" || pathname === "/menu/") return "Меню";
  if (pathname === "/habits" || pathname === "/habits/" || pathname.startsWith("/habits/"))
    return "Привычки";
  if (pathname === "/diary" || pathname === "/diary/") return "Дневник";
  return "Сегодня";
}
