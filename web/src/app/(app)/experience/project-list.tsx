// Projects list: name, verified badge, description, link only when public.
import type { Project } from "@/lib/profile";
import { StatusBadge } from "@/components/ui/status-badge";

export function ProjectList({ projects }: { projects: Project[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {projects.map((project) => (
        <li key={project.id} className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-base font-semibold text-slate-900">{project.name}</h3>
            <StatusBadge status={project.verified ? "verified" : "missing"} />
          </div>
          {project.description ? (
            <p className="mt-2 text-sm text-slate-600">{project.description}</p>
          ) : null}
          <p className="mt-3 text-sm">
            {project.isPublic && project.url ? (
              <a
                href={project.url.startsWith("http") ? project.url : `https://${project.url}`}
                target="_blank"
                rel="noreferrer"
                className="text-blue-700 hover:underline"
              >
                {project.url}
              </a>
            ) : (
              <span className="text-slate-500">Private repository</span>
            )}
          </p>
        </li>
      ))}
    </ul>
  );
}
