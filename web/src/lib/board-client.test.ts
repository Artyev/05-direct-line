import { describe, expect, it } from "vitest";
import { mapBoardResponse, mapNetworkError, resumePlainText } from "./board-client";

describe("mapBoardResponse", () => {
  it("maps 201 to the board application id", () => {
    expect(mapBoardResponse(201, { id: 42, status: "received", url: "/board/applications/42" })).toEqual({
      ok: true,
      applicationId: 42,
      url: "/board/applications/42",
    });
  });

  it("fails when 201 carries no numeric id", () => {
    const result = mapBoardResponse(201, { status: "received" });
    expect(result.ok).toBe(false);
  });

  it("lists the field errors of a 422", () => {
    const result = mapBoardResponse(422, { error: "validation", fields: { email: "Enter a valid e-mail address.", cv: "Attach a CV." } });
    expect(result).toEqual({
      ok: false,
      error: "JobBoard rejected the application: email: Enter a valid e-mail address.; cv: Attach a CV.",
    });
  });

  it("handles a 422 without fields", () => {
    const result = mapBoardResponse(422, {});
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("some fields are invalid");
  });

  it("explains a 401", () => {
    const result = mapBoardResponse(401, { error: "unauthorized" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("BOARD_API_KEY");
  });

  it("explains a 404", () => {
    const result = mapBoardResponse(404, { error: "offer not found" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("does not know this offer");
  });

  it("explains a 500", () => {
    const result = mapBoardResponse(500, null);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("HTTP 500");
  });

  it("falls back for an unexpected status", () => {
    const result = mapBoardResponse(418, null);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("HTTP 418");
  });
});

describe("mapNetworkError", () => {
  it("recognises a timeout", () => {
    const error = new Error("timeout");
    error.name = "TimeoutError";
    expect(mapNetworkError(error)).toContain("15 seconds");
  });

  it("falls back to a reachability message", () => {
    expect(mapNetworkError(new Error("ECONNREFUSED"))).toContain("Could not reach JobBoard");
  });
});

describe("resumePlainText", () => {
  it("renders the resume as plain text", () => {
    const text = resumePlainText({
      name: "Alex Kovac",
      headline: "Junior backend developer",
      summary: "Verified Java and SQL.",
      projects: [{ name: "partner-api", bullets: ["Built the REST API"] }],
      skills: ["Java", "SQL"],
    });
    expect(text).toContain("Alex Kovac");
    expect(text).toContain("- Built the REST API");
    expect(text).toContain("Skills: Java, SQL");
  });
});

