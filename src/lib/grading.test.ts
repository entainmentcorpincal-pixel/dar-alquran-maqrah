import { describe, it, expect } from "vitest";
import { gradeFromMistakes } from "./grading";

describe("gradeFromMistakes", () => {
  it("no mistakes is excellent", () => expect(gradeFromMistakes(0)).toBe("excellent"));
  it("1-2 mistakes is very good", () => expect(gradeFromMistakes(2)).toBe("very_good"));
  it("3-4 mistakes is good", () => expect(gradeFromMistakes(4)).toBe("good"));
  it("5-6 mistakes is acceptable", () => expect(gradeFromMistakes(6)).toBe("acceptable"));
  it("more than 6 must be repeated", () => expect(gradeFromMistakes(7)).toBe("repeat"));
});
