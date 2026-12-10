import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, expect, test, vi } from "vitest"

const { selectParty, resend, state } = vi.hoisted(() => ({
  selectParty: vi.fn<(form: FormData) => Promise<void>>(async () => {}),
  resend: vi.fn<(form: FormData) => Promise<void>>(async () => {}),
  state: { selected: undefined as string | undefined, admin: true },
}))

const PARTY_A = "11111111-1111-4111-8111-111111111111"
const PARTY_B = "22222222-2222-4222-8222-222222222222"

const tables: Record<string, unknown> = {
  christmas_banquets: {
    data: [
      { id: PARTY_A, event_date: "2026-12-18" },
      { id: PARTY_B, event_date: "2026-12-19" },
    ],
    error: null,
  },
  christmas_reservations: {
    data: [
      { id: "r1", contact_name: "Ana Lopez", confirmation_code: "CK-100", guest_count: 3, approval_status: "approved", status: "confirmed" },
      { id: "r2", contact_name: "Ben Ito", confirmation_code: "CK-200", guest_count: 2, approval_status: "approved", status: "confirmed" },
    ],
    error: null,
  },
  christmas_tickets: {
    data: [
      { id: "t1", reservation_id: "r1", token: "tok-1", guest_count: 3 },
      { id: "t2", reservation_id: "r2", token: "tok-2", guest_count: 2 },
    ],
    error: null,
  },
  christmas_delivery_jobs: { data: [], error: null },
}

function query(table: string) {
  const result = tables[table]
  const chain: Record<string, unknown> = {}
  for (const method of ["select", "eq", "order", "or", "limit", "in", "is"]) chain[method] = () => chain
  chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve)
  return chain
}

vi.mock("./actions", () => ({ selectCheckInParty: selectParty, resendTicket: resend }))
vi.mock("@/lib/christmas-staff", () => ({
  christmasStaff: async () => ({ id: "s1", email: "staff@example.com", admin: state.admin }),
}))
vi.mock("@/lib/supabase-admin", () => ({ createAdminClient: () => ({ from: query }) }))
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (state.selected ? { value: state.selected } : undefined),
  }),
}))
vi.mock("next/navigation", () => ({ redirect: vi.fn() }))
vi.mock("@/components/DeliveryQueue", () => ({ default: () => null }))

import CheckInHome from "./page"

const agent = createAgent()

async function renderPage({ selected, q }: { selected?: string; q?: string } = {}) {
  state.selected = selected
  render(await CheckInHome({ searchParams: Promise.resolve({ q }) }))
}

afterEach(() => {
  vi.clearAllMocks()
})

test("the search form submits as GET with q, a 3 character pattern and an 80 character limit", async () => {
  await renderPage({ selected: PARTY_A, q: "Ana" })
  const input = screen.getByLabelText<HTMLInputElement>("Find by name, registration number, or phone")
  expect(input.getAttribute("data-slot")).toBe("input")
  expect(input.name).toBe("q")
  expect(input.getAttribute("pattern")).toBe(".{3,}")
  expect(input.maxLength).toBe(80)
  expect(input.defaultValue).toBe("Ana")
  const form = input.closest("form")!
  expect(form.getAttribute("method")).toBe("get")
  expect(form.hasAttribute("action")).toBe(false)
  const find = within(form).getByRole("button", { name: "Find household" })
  expect(find.getAttribute("type")).toBe("submit")
  expect((find as HTMLButtonElement).disabled).toBe(false)
})

test("Find household is disabled until a party is chosen", async () => {
  await renderPage()
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Find household" }).disabled).toBe(true)
})

test("the party select posts the chosen party under the name party", async () => {
  const user = userEvent.setup()
  await renderPage()
  const trigger = screen.getByRole("combobox", { name: "Party you are staffing" })
  expect(trigger.getAttribute("data-slot")).toBe("select-trigger")
  expect(trigger.textContent).toContain("Choose a party")

  await user.click(trigger)
  await user.click(await screen.findByRole("option", { name: /December 19/ }))
  await user.click(screen.getByRole("button", { name: "Use this party" }))

  await waitFor(() => expect(selectParty).toHaveBeenCalledTimes(1))
  const form = selectParty.mock.calls[0][0]
  expect(form.get("party")).toBe(PARTY_B)
  expect(form.get("returnTo")).toBe("/check-in")
})

test("the party select starts on the party in the cookie", async () => {
  await renderPage({ selected: PARTY_A })
  const trigger = screen.getByRole("combobox", { name: "Party you are staffing" })
  expect(trigger.textContent).toMatch(/December 18/)
  expect(document.querySelector<HTMLTextAreaElement>('[data-slot="select-form-input"][name="party"]')?.value).toBe(PARTY_A)
})

test("each resend button is a submit button named for its household", async () => {
  const user = userEvent.setup()
  await renderPage({ selected: PARTY_A, q: "CK-" })
  const buttons = screen.getAllByRole("button", { name: /^Resend household ticket/ })
  expect(buttons).toHaveLength(2)
  for (const button of buttons) {
    expect(button.getAttribute("type")).toBe("submit")
    expect(button.getAttribute("data-slot")).toBe("button")
  }
  const names = buttons.map((b) => b.getAttribute("aria-label"))
  expect(names).toEqual([
    "Resend household ticket for Ana Lopez, CK-100",
    "Resend household ticket for Ben Ito, CK-200",
  ])
  expect(new Set(names).size).toBe(2)

  await user.click(buttons[1])
  await waitFor(() => expect(resend).toHaveBeenCalledTimes(1))
  const form = resend.mock.calls[0][0]
  expect(form.get("ticketId")).toBe("t2")
  expect(String(form.get("requestId"))).toMatch(/^[a-f0-9-]{36}$/)
})

test("staff who are not administrators get no resend button", async () => {
  state.admin = false
  try {
    await renderPage({ selected: PARTY_A, q: "CK-" })
    expect(screen.queryByRole("button", { name: /^Resend household ticket/ })).toBeNull()
    expect(screen.getAllByRole("link", { name: "Review & check in" })).toHaveLength(2)
  } finally {
    state.admin = true
  }
})

test("the page has no bare input or select and no inline style", async () => {
  await renderPage({ selected: PARTY_A, q: "CK-" })
  expect(document.querySelectorAll("select")).toHaveLength(0)
  for (const input of document.querySelectorAll("input:not([type=hidden])")) {
    expect(input.getAttribute("data-slot")).not.toBeNull()
  }
  expect(document.querySelectorAll("[style]:not([data-slot='select-form-input'])")).toHaveLength(0)
})

test("an agent can choose a party, search, and resend a ticket", async () => {
  await renderPage({ selected: PARTY_A, q: "CK-" })
  const components = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of [
    "Party you are staffing",
    "Use this party",
    "Find by name, registration number, or phone",
    "Find household",
    "Resend household ticket for Ana Lopez, CK-100",
    "Resend household ticket for Ben Ito, CK-200",
  ]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }

  const result = await agent.act({
    steps: [
      { ref: "Find by name, registration number, or phone", action: "setValue", args: ["Ben"] },
      { ref: "Resend household ticket for Ben Ito", action: "press" },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect(screen.getByLabelText<HTMLInputElement>("Find by name, registration number, or phone").value).toBe("Ben")
  await waitFor(() => expect(resend).toHaveBeenCalledTimes(1))
  expect(resend.mock.calls[0][0].get("ticketId")).toBe("t2")

  const party = await agent.act({
    steps: [
      { ref: "Party you are staffing", action: "setValue", args: [PARTY_B] },
      { ref: "Use this party", action: "press" },
    ],
  })
  expect(party.ok, party.error?.message).toBe(true)
  await waitFor(() => expect(selectParty).toHaveBeenCalledTimes(1))
  expect(selectParty.mock.calls[0][0].get("party")).toBe(PARTY_B)
})
