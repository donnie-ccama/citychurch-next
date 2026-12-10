import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/dtk/server", () => ({ getDtkViewer: vi.fn() }))

import { generateMetadata } from "./page"

const meta = (page?: string[]) => generateMetadata({ params: Promise.resolve({ page }) })

describe("discipleship metadata", () => {
  it("gives /discipleship its own description", async () => {
    const m = await meta(undefined)
    expect(m.description).toMatch(/discipleship groups/)
    expect(m.description).not.toMatch(/vibrant community/)
  })

  it("keeps the title and noindex on other segments", async () => {
    for (const page of [["pitfalls"], ["es"], ["es", "training"]]) {
      const m = await meta(page)
      expect(m.title).toBeTruthy()
      expect(m.robots).toEqual({ index: false, follow: false })
    }
    expect((await meta(["pitfalls"])).description).toBeUndefined()
  })
})
