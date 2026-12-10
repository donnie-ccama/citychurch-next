import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, expect, test, vi } from "vitest"

const { approve, deny, rows } = vi.hoisted(() => ({
  approve: vi.fn<(form: FormData) => Promise<void>>(async () => {}),
  deny: vi.fn<(form: FormData) => Promise<void>>(async () => {}),
  rows: [] as Record<string, unknown>[],
}))

vi.mock("@/app/admin/actions", () => ({
  approveDtkRequest: approve,
  denyDtkRequest: deny,
}))
vi.mock("@/lib/dtk/server", () => ({ requireAdmin: vi.fn(async () => {}) }))
vi.mock("@/lib/supabase-admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        order: async () => ({ data: rows }),
      }),
    }),
  }),
}))

import AdminDiscipleshipPage from "./page"

const agent = createAgent()

function request(id: string, email: string, status: string) {
  return {
    id,
    name: `Name ${id}`,
    email,
    note: null,
    status,
    created_at: "2026-06-01T15:00:00Z",
    language: "en",
  }
}

async function renderPage(error?: string) {
  rows.length = 0
  rows.push(
    request("r1", "pending@example.com", "pending"),
    request("r2", "approved@example.com", "approved"),
    request("r3", "denied@example.com", "denied")
  )
  render(await AdminDiscipleshipPage({ searchParams: Promise.resolve({ error }) }))
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

test("every button is a submit button with its own name", async () => {
  await renderPage()
  const buttons = screen.getAllByRole("button")
  expect(buttons).toHaveLength(4)
  for (const button of buttons) expect(button.getAttribute("type")).toBe("submit")
  const names = buttons.map((b) => b.getAttribute("aria-label"))
  expect(names).toEqual([
    "Approve pending@example.com",
    "Deny pending@example.com",
    "Revoke approved@example.com",
    "Approve denied@example.com",
  ])
  expect(new Set(names).size).toBe(names.length)
})

test("each form keeps its hidden id and posts it to its server action", async () => {
  const user = userEvent.setup()
  await renderPage()
  const hidden = document.querySelectorAll<HTMLInputElement>(
    'form input[type="hidden"][name="id"]'
  )
  expect(Array.from(hidden).map((i) => i.value)).toEqual(["r1", "r1", "r2", "r3"])

  await user.click(screen.getByRole("button", { name: "Approve pending@example.com" }))
  expect(approve).toHaveBeenCalledTimes(1)
  expect(approve.mock.calls[0][0].get("id")).toBe("r1")
  expect(deny).not.toHaveBeenCalled()

  await user.click(screen.getByRole("button", { name: "Deny pending@example.com" }))
  expect(deny).toHaveBeenCalledTimes(1)
  expect(deny.mock.calls[0][0].get("id")).toBe("r1")

  await user.click(screen.getByRole("button", { name: "Revoke approved@example.com" }))
  expect(deny).toHaveBeenCalledTimes(2)
  expect(deny.mock.calls[1][0].get("id")).toBe("r2")
})

test("the page has no visible input and no inline style", async () => {
  await renderPage()
  expect(document.querySelectorAll("input:not([type=hidden]), textarea, select")).toHaveLength(0)
  expect(document.querySelectorAll("[style]")).toHaveLength(0)
})

test("an error shows as an alert", async () => {
  await renderPage("Something failed.")
  expect(within(screen.getByRole("alert")).getByText("Something failed.")).toBeTruthy()
})

test("an agent can find and press every row action", async () => {
  await renderPage()
  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of [
    "Approve pending@example.com",
    "Deny pending@example.com",
    "Revoke approved@example.com",
    "Approve denied@example.com",
  ]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }
  const result = await agent.act({
    steps: [{ ref: "Approve denied@example.com", action: "press" }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  await vi.waitFor(() => expect(approve).toHaveBeenCalledTimes(1))
  expect(approve.mock.calls[0][0].get("id")).toBe("r3")
})
