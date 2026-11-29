// Opt-in group insights on /applications. The cohort is SIMULATED (lib/cohort-sim.ts, 40 synthetic students);
// every number carries the SIMULATED label. Off: explains what would be shared. Server component.
import { cohortInsights, MIN_COHORT_GROUP, SIMULATED_COHORT } from "@/lib/cohort-sim";
import { CohortToggle } from "./cohort-toggle";
import { SimulatedLabel } from "./status-icon";

export function CohortCard({ optedIn }: { optedIn: boolean }) {
  return (
    <section aria-labelledby="cohort" className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-700">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="cohort" className="text-base font-semibold text-slate-900">
            Group insights <SimulatedLabel />
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Opt-in. Would share only: role family, outcome (interview / offer / rejection / no reply) and CV features
            (CV language, public project link yes/no, whether the CV led with a project matching the role). Never CV text,
            letters, names or employers.
          </p>
        </div>
        <CohortToggle optedIn={optedIn} />
      </div>

      {optedIn ? (
        <div className="mt-4 space-y-4">
          <p className="text-xs text-slate-600">
            Group insights (SIMULATED cohort of {SIMULATED_COHORT.length} students) — synthetic demo data, not real
            students. Groups under {MIN_COHORT_GROUP} students are hidden.
          </p>
          {cohortInsights().map((insight) => (
            <div key={insight.title}>
              <h3 className="text-sm font-medium text-slate-900">{insight.title}</h3>
              <table className="mt-1 w-full text-left text-sm">
                <thead className="text-xs text-slate-500">
                  <tr>
                    <th scope="col" className="py-1 font-medium">Group</th>
                    <th scope="col" className="py-1 font-medium">Students (n)</th>
                    <th scope="col" className="py-1 font-medium">Interviews / applications</th>
                    <th scope="col" className="py-1 font-medium">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-xs">
                  {insight.groups.map((group) => (
                    <tr key={group.label}>
                      <td className="py-1 font-sans text-sm">{group.label}</td>
                      <td className="py-1">n = {group.students}</td>
                      <td className="py-1">
                        {group.interviews} / {group.applications}
                      </td>
                      <td className="py-1">
                        {group.ratePercent === null ? "hidden (n too small)" : `${group.ratePercent} %`}{" "}
                        <span className="font-sans">{group.simulated}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          <p className="text-xs text-slate-500">Correlation across a group, not proof of cause.</p>
        </div>
      ) : null}
    </section>
  );
}
