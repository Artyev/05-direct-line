import { describe, expect, it } from "vitest";
import { UPLOAD_LIMIT_BYTES, uploadTooLarge } from "./upload-limit";

describe("uploadTooLarge", () => {
  it("accepts files up to the limit together", () => {
    expect(uploadTooLarge([{ name: "a.jsonl", size: UPLOAD_LIMIT_BYTES }])).toBeNull();
    expect(uploadTooLarge([])).toBeNull();
  });

  it("names the file and the limit when one file is too large", () => {
    expect(uploadTooLarge([{ name: "cv.pdf", size: 7 * 1024 * 1024 }])).toBe(
      "cv.pdf is 7.0 MB; the limit is 5 MB. Choose a smaller file.",
    );
  });

  it("adds up several files", () => {
    const files = [3, 3].map((mb, i) => ({ name: `s${i}.jsonl`, size: mb * 1024 * 1024 }));
    expect(uploadTooLarge(files)).toBe("The selected files are 6.0 MB together; the limit is 5 MB. Choose fewer or smaller files.");
  });
});
