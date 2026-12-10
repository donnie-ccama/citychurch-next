import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import AdminProofOfLife from "./page"

let approve = false
const agent = createAgent({ allow: (step) => !step.confirm || approve })

interface Submission {
  id: string
  photo_url: string
  description: string | null
  status: string
  created_at: string
}

const PENDING: Submission = {
  id: "pol-1",
  photo_url: "/one.jpg",
  description: "Kids at the park",
  status: "pending",
  created_at: "2026-06-01T15:00:00Z",
}
const APPROVED: Submission = {
  id: "pol-2",
  photo_url: "/two.jpg",
  description: "Choir practice",
  status: "approved",
  created_at: "2026-06-02T15:00:00Z",
}
const NO_CAPTION: Submission = {
  id: "pol-3",
  photo_url: "/three.jpg",
  description: null,
  status: "pending",
  created_at: "2026-06-03T15:00:00Z",
}

const LIST = "/api/proof-of-life/list"
const APPROVE = "/api/proof-of-life/approve-by-id"
const REMOVE = "/api/proof-of-life/remove"

type Handler = (init?: RequestInit) => Response
let routes: Record<string, Handler>
let fetchMock: ReturnType<typeof vi.fn>
let alertSpy: ReturnType<typeof vi.spyOn>
let confirmSpy: ReturnType<typeof vi.spyOn>

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

beforeEach(() => {
  approve = false
  routes = {
    [`GET ${LIST}`]: () => json({ submissions: [PENDING, APPROVED, NO_CAPTION] }),
  }
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${url}`
    const handler = routes[key]
    if (!handler) throw new Error(`No mock for ${key}`)
    return handler(init)
  })
  vi.stubGlobal("fetch", fetchMock)
  alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {})
  confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true)
})

afterEach(() => {
  expect(alertSpy).not.toHaveBeenCalled()
  expect(confirmSpy).not.toHaveBeenCalled()
  alertSpy.mockRestore()
  confirmSpy.mockRestore()
  vi.unstubAllGlobals()
})

function calls(method: string, url: string) {
  return fetchMock.mock.calls.filter(
    ([callUrl, init]) => callUrl === url && (init?.method ?? "GET") === method
  )
}

async function renderPage() {
  render(<AdminProofOfLife />)
  await screen.findByText("Kids at the park")
}

test("the status tabs show counts, start on All, and arrow keys change the list", async () => {
  const user = userEvent.setup()
  await renderPage()

  const all = screen.getByRole("tab", { name: "All (3)" })
  expect(all.getAttribute("aria-selected")).toBe("true")
  expect(screen.getByRole("tab", { name: "Pending (2)" })).toBeTruthy()
  expect(screen.getByRole("tab", { name: "Approved (1)" })).toBeTruthy()
  expect(screen.getByText("Choir practice")).toBeTruthy()

  all.focus()
  await user.keyboard("{ArrowRight}")
  const pending = screen.getByRole("tab", { name: "Pending (2)" })
  expect(document.activeElement).toBe(pending)
  expect(pending.getAttribute("aria-selected")).toBe("true")
  expect(screen.getByText("Kids at the park")).toBeTruthy()
  expect(screen.queryByText("Choir practice")).toBeNull()

  await user.keyboard("{ArrowRight}")
  expect(screen.getByRole("tab", { name: "Approved (1)" }).getAttribute("aria-selected")).toBe(
    "true"
  )
  expect(screen.getByText("Choir practice")).toBeTruthy()
  expect(screen.queryByText("Kids at the park")).toBeNull()
})

test("Delete opens a dialog that names the photo, and Cancel sends nothing and returns focus", async () => {
  const user = userEvent.setup()
  await renderPage()

  const trigger = screen.getByRole("button", { name: "Delete Kids at the park" })
  await user.click(trigger)
  const dialog = await screen.findByRole("alertdialog")
  const titleId = dialog.getAttribute("aria-labelledby")!
  expect(document.getElementById(titleId)!.textContent).toBe("Delete “Kids at the park”?")

  await user.click(within(dialog).getByRole("button", { name: "Keep photo" }))
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
  expect(calls("POST", REMOVE)).toHaveLength(0)
  await waitFor(() => expect(document.activeElement).toBe(trigger))
})

test("a photo with no caption gets a name from its date", async () => {
  const user = userEvent.setup()
  await renderPage()

  await user.click(screen.getByRole("button", { name: "Delete Photo from Jun 3, 2026" }))
  const dialog = await screen.findByRole("alertdialog")
  const titleId = dialog.getAttribute("aria-labelledby")!
  expect(document.getElementById(titleId)!.textContent).toBe(
    "Delete “Photo from Jun 3, 2026”?"
  )
})

test("Delete forever sends one request, removes the photo and focuses the next Delete button", async () => {
  routes[`POST ${REMOVE}`] = () => json({ success: true })
  const user = userEvent.setup()
  await renderPage()

  await user.click(screen.getByRole("button", { name: "Delete Kids at the park" }))
  const dialog = await screen.findByRole("alertdialog")
  await user.click(within(dialog).getByRole("button", { name: "Delete forever" }))

  await waitFor(() => expect(screen.queryByText("Kids at the park")).toBeNull())
  const removes = calls("POST", REMOVE)
  expect(removes).toHaveLength(1)
  expect(removes[0][1].headers).toEqual({ "Content-Type": "application/json" })
  expect(JSON.parse(removes[0][1].body)).toEqual({ id: "pol-1" })
  expect(await screen.findByText("Photo deleted.")).toBeTruthy()
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Delete Choir practice" })
    )
  )
  expect(screen.getByRole("tab", { name: "All (2)" })).toBeTruthy()
})

test("deleting the last photo in a tab focuses the selected tab", async () => {
  routes[`POST ${REMOVE}`] = () => json({ success: true })
  const user = userEvent.setup()
  await renderPage()

  await user.click(screen.getByRole("tab", { name: "Approved (1)" }))
  await user.click(screen.getByRole("button", { name: "Delete Choir practice" }))
  const dialog = await screen.findByRole("alertdialog")
  await user.click(within(dialog).getByRole("button", { name: "Delete forever" }))

  expect(await screen.findByText("No approved photos yet.")).toBeTruthy()
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Approved (0)" }))
  )
  expect(calls("POST", REMOVE)).toHaveLength(1)
})

test("Approve sends one request with no dialog and marks the photo approved", async () => {
  routes[`POST ${APPROVE}`] = () => json({ success: true })
  const user = userEvent.setup()
  await renderPage()

  await user.click(screen.getByRole("button", { name: "Approve Kids at the park" }))

  expect(await screen.findByText("Photo approved.")).toBeTruthy()
  expect(screen.queryByRole("alertdialog")).toBeNull()
  const approves = calls("POST", APPROVE)
  expect(approves).toHaveLength(1)
  expect(approves[0][1].headers).toEqual({ "Content-Type": "application/json" })
  expect(JSON.parse(approves[0][1].body)).toEqual({ id: "pol-1" })
  expect(screen.getByRole("tab", { name: "Approved (2)" })).toBeTruthy()
  expect(screen.queryByRole("button", { name: "Approve Kids at the park" })).toBeNull()
})

test("Approve in the All tab keeps focus on the same photo's Delete button", async () => {
  routes[`POST ${APPROVE}`] = () => json({ success: true })
  const user = userEvent.setup()
  await renderPage()

  await user.click(screen.getByRole("button", { name: "Approve Kids at the park" }))

  expect(await screen.findByText("Photo approved.")).toBeTruthy()
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Delete Kids at the park" })
    )
  )
})

test("Approve in the Pending tab moves focus to the next Approve button", async () => {
  routes[`POST ${APPROVE}`] = () => json({ success: true })
  const user = userEvent.setup()
  await renderPage()

  await user.click(screen.getByRole("tab", { name: "Pending (2)" }))
  await user.click(screen.getByRole("button", { name: "Approve Kids at the park" }))

  await waitFor(() => expect(screen.queryByText("Kids at the park")).toBeNull())
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Approve Photo from Jun 3, 2026" })
    )
  )
  expect(calls("POST", APPROVE)).toHaveLength(1)
})

test("Approve of the last pending photo focuses the selected tab", async () => {
  routes[`GET ${LIST}`] = () => json({ submissions: [PENDING, APPROVED] })
  routes[`POST ${APPROVE}`] = () => json({ success: true })
  const user = userEvent.setup()
  await renderPage()

  await user.click(screen.getByRole("tab", { name: "Pending (1)" }))
  await user.click(screen.getByRole("button", { name: "Approve Kids at the park" }))

  expect(await screen.findByText("No pending submissions.")).toBeTruthy()
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Pending (0)" }))
  )
})

test("Approve keeps focus and ignores a second press while it runs", async () => {
  let finish: (res: Response) => void = () => {}
  const user = userEvent.setup()
  await renderPage()
  fetchMock.mockImplementationOnce(
    () => new Promise<Response>((resolve) => (finish = resolve))
  )

  const button = screen.getByRole("button", { name: "Approve Kids at the park" })
  await user.click(button)
  await user.click(button)
  expect(document.activeElement).toBe(button)
  expect(button.getAttribute("aria-busy")).toBe("true")
  expect(button.hasAttribute("disabled")).toBe(false)
  expect(calls("POST", APPROVE)).toHaveLength(1)

  finish(json({ success: true }))
  expect(await screen.findByText("Photo approved.")).toBeTruthy()
})

test("a failed approve shows an error toast", async () => {
  routes[`POST ${APPROVE}`] = () => json({ error: "Database error" }, 500)
  const user = userEvent.setup()
  await renderPage()

  await user.click(screen.getByRole("button", { name: "Approve Kids at the park" }))

  expect(await screen.findByText("Database error")).toBeTruthy()
  expect(screen.getByRole("tab", { name: "Pending (2)" })).toBeTruthy()
})

test("a 401 on approve shows the session notice", async () => {
  routes[`POST ${APPROVE}`] = () => json({ error: "Unauthorized" }, 401)
  const user = userEvent.setup()
  await renderPage()

  await user.click(screen.getByRole("button", { name: "Approve Kids at the park" }))

  const notice = await screen.findByText(/Your session ended\./)
  expect(notice.closest('[role="alert"]')).toBeTruthy()
  expect(screen.getByRole("link", { name: "Sign in again." }).getAttribute("href")).toBe(
    "/admin/login?redirect=%2Fadmin%2Fproof-of-life"
  )
  expect(screen.getByRole("tab", { name: "Pending (2)" })).toBeTruthy()
})

test("a 401 on delete shows the session notice and keeps the photo", async () => {
  routes[`POST ${REMOVE}`] = () => json({ error: "Unauthorized" }, 401)
  const user = userEvent.setup()
  await renderPage()

  await user.click(screen.getByRole("button", { name: "Delete Kids at the park" }))
  const dialog = await screen.findByRole("alertdialog")
  await user.click(within(dialog).getByRole("button", { name: "Delete forever" }))

  expect(await screen.findByText(/Your session ended\./)).toBeTruthy()
  expect(screen.getByText("Kids at the park")).toBeTruthy()
  expect(calls("POST", REMOVE)).toHaveLength(1)
})

test("a 401 on the list shows the session notice", async () => {
  routes[`GET ${LIST}`] = () => json({ error: "Unauthorized" }, 401)
  render(<AdminProofOfLife />)

  expect(await screen.findByText(/Your session ended\./)).toBeTruthy()
  expect(screen.getByText("No submissions yet.")).toBeTruthy()
})

test("an agent can find every control, and delete needs a person", async () => {
  routes[`POST ${APPROVE}`] = () => json({ success: true })
  routes[`POST ${REMOVE}`] = () => json({ success: true })
  await renderPage()

  const components = agent
    .snapshot()
    .filter(
      (entry) =>
        !entry.offPage && entry.component !== "more" && entry.component !== "closed"
    )
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of [
    "Status",
    "Approve Kids at the park",
    "Delete Kids at the park",
    "Delete Choir practice",
  ]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }

  const picked = await agent.act({
    steps: [{ ref: "Status", action: "setValue", args: ["pending"] }],
  })
  expect(picked.ok, picked.error?.message).toBe(true)
  await waitFor(() =>
    expect(screen.getByRole("tab", { name: "Pending (2)" }).getAttribute("aria-selected")).toBe(
      "true"
    )
  )

  // An agent tab change keeps the All panel mounted, so each ref names its tab.
  const approved = await agent.act({
    steps: [{ ref: "Pending (2) > Approve Kids at the park", action: "press", args: [] }],
  })
  expect(approved.ok, approved.error?.message).toBe(true)
  await waitFor(() => expect(calls("POST", APPROVE)).toHaveLength(1))

  const remove = {
    steps: [
      {
        ref: "Pending (1) > Delete Photo from Jun 3, 2026",
        action: "press",
        args: ["Delete forever"],
      },
    ],
  }
  expect((await agent.act(remove)).ok).toBe(false)
  expect(calls("POST", REMOVE)).toHaveLength(0)
  approve = true
  const removed = await agent.act(remove)
  expect(removed.ok, removed.error?.message).toBe(true)
  await waitFor(() => expect(calls("POST", REMOVE)).toHaveLength(1))
})

test("a successful approve after a 401 hides the session notice", async () => {
  let status = 401
  routes[`POST ${APPROVE}`] = () =>
    status === 401 ? json({ error: "Unauthorized" }, 401) : json({ success: true })
  const user = userEvent.setup()
  await renderPage()

  await user.click(screen.getByRole("button", { name: "Approve Kids at the park" }))
  expect(await screen.findByText(/Your session ended\./)).toBeTruthy()

  status = 200
  await user.click(screen.getByRole("button", { name: "Approve Kids at the park" }))
  expect(await screen.findByText("Photo approved.")).toBeTruthy()
  expect(screen.queryByText(/Your session ended\./)).toBeNull()
})

test("a successful delete after a 401 hides the session notice", async () => {
  let status = 401
  routes[`POST ${REMOVE}`] = () =>
    status === 401 ? json({ error: "Unauthorized" }, 401) : json({ success: true })
  const user = userEvent.setup()
  await renderPage()

  for (const next of [200, 0]) {
    await user.click(screen.getByRole("button", { name: "Delete Kids at the park" }))
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: "Delete forever" }))
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
    if (next) {
      expect(await screen.findByText(/Your session ended\./)).toBeTruthy()
      status = next
    }
  }

  expect(await screen.findByText("Photo deleted.")).toBeTruthy()
  expect(screen.queryByText(/Your session ended\./)).toBeNull()
})
