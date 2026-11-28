// Human labels for the role families used in search preferences.
// Pure module — unit-tested in families.test.ts. Keys mirror FAMILIES in profile-input.ts.
import type { Family } from "./profile-input";

export const FAMILY_LABELS: Record<Family, string> = {
  backend: "Java/Backend",
  fullstack: "Full-stack",
  frontend: "Frontend",
  mobile: "Mobile",
  devops_cloud: "DevOps / Cloud",
  data_ai_ml: "Data / AI / ML",
  qa_testing: "QA / Testing",
  security: "Security",
  sysadmin_network: "Sysadmin / Network",
  it_support: "IT support",
  analyst_pm: "Analyst / PM",
  erp_sap: "ERP / SAP",
  embedded: "Embedded",
  other: "Other",
};
