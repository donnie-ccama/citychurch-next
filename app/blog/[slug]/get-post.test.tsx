import { beforeEach, expect, test, vi } from "vitest"

const single = vi.hoisted(() => vi.fn())
vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  cache: <T,>(fn: T) => fn,
}))
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND")
  },
}))
vi.mock("@/lib/supabase-server", () => ({
  createServerClient: () => {
    const chain: Record<string, unknown> = {}
    for (const m of ["from", "select", "eq"]) chain[m] = () => chain
    chain.single = single
    return chain
  },
}))

import { getPost } from "./get-post"

beforeEach(() => single.mockReset())

test("no row gives notFound", async () => {
  single.mockResolvedValue({ data: null, error: { code: "PGRST116", message: "no rows" } })
  await expect(getPost("x")).rejects.toThrow("NEXT_NOT_FOUND")
})

test("no error and no data gives notFound", async () => {
  single.mockResolvedValue({ data: null, error: null })
  await expect(getPost("x")).rejects.toThrow("NEXT_NOT_FOUND")
})

test("another error throws and is not a 404", async () => {
  single.mockResolvedValue({ data: null, error: { code: "57014", message: "timeout" } })
  await expect(getPost("x")).rejects.toThrow("Blog post query failed: timeout")
})

test("a row returns the post", async () => {
  single.mockResolvedValue({ data: { slug: "x", title: "T" }, error: null })
  await expect(getPost("x")).resolves.toMatchObject({ title: "T" })
})
