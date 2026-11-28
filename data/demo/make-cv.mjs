// Generates data/demo/Alex_Kovac_CV.pdf — a SIMULATED one-page CV with selectable text.
// Uses only Node built-ins. Run once from the repository root: node data/demo/make-cv.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

const LINES = [
  "Alex Kovac",
  "Junior Backend Developer - Bratislava, Slovakia",
  "alex.kovac@example.com | github.com/alex-k",
  "",
  "SUMMARY",
  "Junior backend developer focused on Java and Spring Boot, with hands-on PostgreSQL",
  "experience and a habit of testing what I ship.",
  "",
  "SKILLS",
  "Java 17, Spring Boot, PostgreSQL, SQL, Docker, Git, JUnit, CI/CD (GitHub Actions)",
  "",
  "EXPERIENCE",
  "Partner API (personal project, 2026)",
  "- Built a Spring Boot REST service backed by PostgreSQL.",
  "- Wrote SQL migrations and tuned slow queries with EXPLAIN ANALYZE.",
  "- Containerised the service with Docker and added a GitHub Actions CI workflow.",
  "",
  "EDUCATION",
  "BSc Computer Science, Comenius University Bratislava, 2025",
];

const escape = (text) => text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

const content = [
  "BT",
  "/F1 11 Tf",
  "14 TL",
  "56 780 Td",
  ...LINES.flatMap((line) => [`(${escape(line)}) Tj`, "T*"]),
  "ET",
].join("\n");

const objects = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`,
];

let pdf = "%PDF-1.4\n";
const offsets = [];
objects.forEach((body, index) => {
  offsets.push(Buffer.byteLength(pdf, "latin1"));
  pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
});
const xrefOffset = Buffer.byteLength(pdf, "latin1");
pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
for (const offset of offsets) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

fs.writeFileSync(path.join(here, "Alex_Kovac_CV.pdf"), Buffer.from(pdf, "latin1"));
console.log("Wrote Alex_Kovac_CV.pdf");

