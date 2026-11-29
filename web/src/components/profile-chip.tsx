// Sidebar footer: initials avatar and name; a link to the profile (Experience).
import Link from "next/link";
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function ProfileChip({ name }: { name: string }) {
  return (
    <Link
      href="/experience"
      className="flex items-center gap-3 rounded-md border border-slate-200 bg-white px-3 py-2 hover:bg-slate-100"
    >
      <span className="grid size-8 place-items-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700">
        {initials(name)}
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-slate-900">{name}</p>
        <p className="text-xs text-slate-500">Your profile</p>
      </div>
    </Link>
  );
}
