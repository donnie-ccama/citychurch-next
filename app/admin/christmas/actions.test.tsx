import { beforeEach, expect, test, vi } from "vitest"

const requireAdmin = vi.hoisted(() => vi.fn())
const createSupabaseSSR = vi.hoisted(() => vi.fn())

vi.mock("@/lib/dtk/server", () => ({ requireAdmin }))
vi.mock("@/lib/supabase-ssr", () => ({ createSupabaseSSR }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))

import { cancelChristmasReservation } from "./actions"

function form(id = "r-1") {
  const data = new FormData()
  data.set("reservationId", id)
  return data
}

beforeEach(() => {
  requireAdmin.mockReset().mockRejectedValue(new Error("Not authorized"))
  createSupabaseSSR.mockReset()
})

test("returns session-ended and cancels nothing when the admin check fails", async () => {
  await expect(cancelChristmasReservation(form())).resolves.toStrictEqual({
    ok: false,
    reason: "session-ended",
  })
  expect(createSupabaseSSR).not.toHaveBeenCalled()
})

test("another error from the admin check is thrown", async () => {
  requireAdmin.mockRejectedValue(new Error("Supabase URL is missing"))
  await expect(cancelChristmasReservation(form())).rejects.toThrow("Supabase URL is missing")
})

test("a signed-in admin cancels the reservation", async () => {
  requireAdmin.mockResolvedValue("admin@example.com")
  const rpc = vi.fn().mockResolvedValue({ error: null })
  createSupabaseSSR.mockResolvedValue({ rpc })
  await expect(cancelChristmasReservation(form("r-9"))).resolves.toStrictEqual({ ok: true })
  expect(rpc).toHaveBeenCalledWith("cancel_christmas_reservation", { p_reservation_id: "r-9" })
})
