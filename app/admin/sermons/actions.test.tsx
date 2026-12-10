import { beforeEach, expect, test, vi } from "vitest"

const requireAdmin = vi.hoisted(() => vi.fn())
const createSupabaseSSR = vi.hoisted(() => vi.fn())

vi.mock("@/lib/dtk/server", () => ({ requireAdmin }))
vi.mock("@/lib/supabase-ssr", () => ({ createSupabaseSSR }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/vimeo", () => ({ fetchVimeoOEmbed: vi.fn(), parseVimeoUrl: vi.fn() }))

import { deleteSermon, previewVimeo, saveSermon } from "./actions"
import { fetchVimeoOEmbed, parseVimeoUrl } from "@/lib/vimeo"

const INPUT = {
  title: "Hope",
  speaker: "Ann",
  series: "",
  sermon_date: "2026-04-05",
  video_url: "",
  description: "",
  scripture_reference: "",
  transcript_markdown: "",
  featured: false,
  published: true,
}

beforeEach(() => {
  requireAdmin.mockReset().mockRejectedValue(new Error("Not authorized"))
  createSupabaseSSR.mockReset()
  vi.mocked(parseVimeoUrl).mockReset()
  vi.mocked(fetchVimeoOEmbed).mockReset()
})

test("saveSermon returns session-ended and does not throw when the admin check fails", async () => {
  await expect(saveSermon(INPUT)).resolves.toStrictEqual({ ok: false, reason: "session-ended" })
  expect(createSupabaseSSR).not.toHaveBeenCalled()
})

test("deleteSermon returns session-ended and does not throw when the admin check fails", async () => {
  await expect(deleteSermon("s-1")).resolves.toStrictEqual({ ok: false, reason: "session-ended" })
  expect(createSupabaseSSR).not.toHaveBeenCalled()
})

test("deleteSermon still throws for a missing id", async () => {
  await expect(deleteSermon("")).rejects.toThrow("id required")
})

test("saveSermon still throws a validation error for a signed-in admin", async () => {
  requireAdmin.mockResolvedValue("admin@example.com")
  createSupabaseSSR.mockResolvedValue({})
  await expect(saveSermon({ ...INPUT, title: " " })).rejects.toThrow("Title is required")
})

test("another error from the admin check is thrown, not read as session-ended", async () => {
  requireAdmin.mockRejectedValue(new Error("Supabase URL is missing"))
  await expect(saveSermon(INPUT)).rejects.toThrow("Supabase URL is missing")
  await expect(deleteSermon("s-1")).rejects.toThrow("Supabase URL is missing")
})

test("previewVimeo returns session-ended and looks up nothing when the admin check fails", async () => {
  await expect(previewVimeo("https://vimeo.com/123")).resolves.toStrictEqual({
    ok: false,
    reason: "session-ended",
  })
  expect(parseVimeoUrl).not.toHaveBeenCalled()
  expect(fetchVimeoOEmbed).not.toHaveBeenCalled()
})

test("previewVimeo looks up the video for a signed-in admin", async () => {
  requireAdmin.mockResolvedValue("admin@example.com")
  createSupabaseSSR.mockResolvedValue({})
  vi.mocked(parseVimeoUrl).mockReturnValue({ id: "123" } as ReturnType<typeof parseVimeoUrl>)
  vi.mocked(fetchVimeoOEmbed).mockResolvedValue({
    title: "Hope",
    duration: 60,
    thumbnail_url: "https://i.vimeocdn.com/x.jpg",
    author_name: "Ann",
  } as Awaited<ReturnType<typeof fetchVimeoOEmbed>>)
  await expect(previewVimeo("https://vimeo.com/123")).resolves.toMatchObject({
    ok: true,
    preview: { vimeo_id: "123", title: "Hope" },
  })
})
