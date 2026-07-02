// src/lib/normalize.test.ts
import { normalizeTask, normalizeTasks } from "./normalize";

describe("normalizeTask", () => {
  it("normalizes a well-formed task", () => {
    const t = normalizeTask({
      id: "t1",
      title: "Task 1",
      type: "image",
      status: "in_progress",
      assignee: { id: "u1", name: "Asha" },
      annotationCount: 3,
      updatedAt: 1719600000000,
      meta: {},
    });

    expect(t.type).toBe("image");
    expect(t.status).toBe("in_progress");
    expect(t.assignee).toEqual({ id: "u1", name: "Asha" });
    expect(t.annotationCount).toBe(3);
    expect(t.updatedAt).toBe(1719600000000);
    expect(t.warnings).toHaveLength(0);
  });

  it("normalizes inconsistent status casing/spelling", () => {
    expect(normalizeTask({ id: "1", status: "InProgress" }).status).toBe("in_progress");
    expect(normalizeTask({ id: "2", status: "QA" }).status).toBe("qa");
    expect(normalizeTask({ id: "3", status: "BLOCKED" }).status).toBe("blocked");
    expect(normalizeTask({ id: "4", status: "done" }).status).toBe("done");
  });

  it("falls back to 'unknown' status for garbage input without dropping the task", () => {
    const t = normalizeTask({ id: "5", status: "??? totally-bogus" });
    expect(t.status).toBe("unknown");
    expect(t.warnings.some((w) => w.includes("status"))).toBe(true);
  });

  it("parses both epoch-ms and ISO-string updatedAt", () => {
    const epoch = normalizeTask({ id: "1", updatedAt: 1719600000000 });
    const iso = normalizeTask({ id: "2", updatedAt: new Date(1719600000000).toISOString() });
    expect(epoch.updatedAt).toBe(1719600000000);
    expect(iso.updatedAt).toBe(1719600000000);
  });

  it("coerces a string annotationCount to a number", () => {
    const t = normalizeTask({ id: "1", annotationCount: "7" });
    expect(t.annotationCount).toBe(7);
    expect(typeof t.annotationCount).toBe("number");
  });

  it("treats a null assignee as unassigned without warning", () => {
    const t = normalizeTask({ id: "1", assignee: null });
    expect(t.assignee).toBeNull();
    expect(t.warnings.some((w) => w.includes("assignee"))).toBe(false);
  });

  it("tags unrecognized task types as unknown but preserves the original", () => {
    const t = normalizeTask({ id: "1", type: "video" });
    expect(t.type).toBe("unknown");
    if (t.type === "unknown") {
      expect(t.originalType).toBe("video");
    }
  });

  it("never throws and never drops a task for a completely malformed payload", () => {
    expect(() => normalizeTask(null)).not.toThrow();
    expect(() => normalizeTask("not an object")).not.toThrow();
    expect(() => normalizeTask(undefined)).not.toThrow();
    const t = normalizeTask(null);
    expect(t.id).toBeTruthy();
    expect(t.warnings.length).toBeGreaterThan(0);
  });

  it("normalizeTasks preserves the input count 1:1", () => {
    const raw = [{ id: "1" }, null, { id: "2", status: "weird" }, "garbage"];
    const result = normalizeTasks(raw);
    expect(result).toHaveLength(raw.length);
  });
});
