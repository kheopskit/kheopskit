import { describe, expect, it } from "vitest";
import { arraysEqual } from "./arraysEqual";

describe("arraysEqual", () => {
	it("is true for distinct arrays with the same items in the same order", () => {
		expect(arraysEqual(["a", "b"], ["a", "b"])).toBe(true);
		expect(arraysEqual([], [])).toBe(true);
	});

	it("is false when the order differs", () => {
		expect(arraysEqual(["a", "b"], ["b", "a"])).toBe(false);
	});

	it("is false when the lengths differ", () => {
		expect(arraysEqual(["a"], ["a", "a"])).toBe(false);
		expect(arraysEqual(["a", "a"], ["a"])).toBe(false);
	});

	it("is false when an item differs", () => {
		expect(arraysEqual(["a", "b"], ["a", "c"])).toBe(false);
	});
});
