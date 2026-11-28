import { describe, expect, it } from "vitest";
import { signalsFromFiles } from "./git-signals";

const files = [
  {
    path: "pom.xml",
    content: `<project>
  <properties><java.version>17</java.version></properties>
  <dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-web</artifactId></dependency>
  <dependency><groupId>org.postgresql</groupId><artifactId>postgresql</artifactId></dependency>
</project>`,
  },
  { path: "Dockerfile", content: "FROM eclipse-temurin:17-jre\nCOPY target/app.jar app.jar" },
  { path: ".github/workflows/ci.yml", content: "jobs:\n  build:\n    steps:\n      - run: mvn -B verify" },
  { path: "src/main/resources/schema.sql", content: "CREATE TABLE catalog (id BIGINT PRIMARY KEY);" },
];

describe("signalsFromFiles", () => {
  it("detects Spring Boot with the manifest line as evidence", () => {
    const signals = signalsFromFiles(files);
    const spring = signals.find((signal) => signal.skill === "Spring Boot");
    expect(spring?.evidence).toContain("spring-boot-starter-web");
    expect(spring?.actor).toBe("unclear");
  });

  it("detects Docker, CI/CD and SQL", () => {
    const skills = signalsFromFiles(files).map((signal) => signal.skill);
    expect(skills).toContain("Docker");
    expect(skills).toContain("CI/CD");
    expect(skills).toContain("SQL");
  });

  it("returns nothing for unknown files", () => {
    expect(signalsFromFiles([{ path: "notes.txt", content: "hello" }])).toEqual([]);
  });
});

