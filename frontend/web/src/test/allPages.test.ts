import { describe, expect, it } from "vitest";
import { fetchAllPages } from "@/lib/allPages";

describe("fetchAllPages", () => {
  it("joins every page in order", async () => {
    const asked: number[] = [];
    const rows = await fetchAllPages<number>(async (page) => {
      asked.push(page);
      return { data: { data: [page * 10, page * 10 + 1], meta: { last_page: 3 } } };
    }, "failed");

    expect(rows).toEqual([10, 11, 20, 21, 30, 31]);
    expect(asked).toEqual([1, 2, 3]);
  });

  it("stops after one page when there is no paging information", async () => {
    expect(await fetchAllPages(async () => ({ data: { data: [1] } }), "failed")).toEqual([1]);
  });

  it("fails as a whole when any page fails, so a partial list is never shown", async () => {
    await expect(
      fetchAllPages(async (page) => {
        if (page === 2) return { error: { message: "Server busy" } };
        return { data: { data: [1], meta: { last_page: 2 } } };
      }, "failed"),
    ).rejects.toThrow("Server busy");
  });
});
