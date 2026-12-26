// Current screen label included in feedback reports.
export function screenForPath(pathname: string): string {
  if (pathname === "/") return "Today";
  if (pathname === "/projects" || pathname === "/projects/") return "Projects";
  if (pathname.startsWith("/projects/")) return "Project";
  if (pathname === "/spheres" || pathname === "/spheres/") return "Spheres";
  if (pathname.startsWith("/spheres/")) return "Sphere";
  if (pathname === "/menu" || pathname === "/menu/") return "Menu";
  if (pathname === "/habits" || pathname === "/habits/" || pathname.startsWith("/habits/"))
    return "Habits";
  if (pathname === "/notes" || pathname === "/notes/") return "Notes";
  if (pathname === "/ideas" || pathname === "/ideas/") return "Idea catcher";
  if (pathname === "/search" || pathname === "/search/") return "Search";
  if (pathname === "/agents" || pathname === "/agents/") return "Agents";
  if (pathname === "/data" || pathname === "/data/") return "Data & backups";
  return "Today";
}
