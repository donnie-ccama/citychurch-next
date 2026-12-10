import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import type { Sermon } from "@/lib/types"

const actions = vi.hoisted(() => ({
  saveSermon: vi.fn(),
  deleteSermon: vi.fn(),
  previewVimeo: vi.fn(),
}))
const refresh = vi.hoisted(() => vi.fn())

vi.mock("./actions", () => actions)
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }))

import SermonsAdminClient from "./SermonsAdminClient"

let approve = false
const agent = createAgent({ allow: (step) => !step.confirm || approve })

function sermon(id: string, title: string): Sermon {
  return {
    id,
    title,
    slug: `${id}-slug`,
    speaker: "Pastor Joe",
    series: "Ephesians",
    sermon_date: "2026-06-01",
    video_url: "",
    vimeo_id: null,
    thumbnail_url: null,
    duration_seconds: null,
    description: "About grace",
    scripture_reference: "Ephesians 2:8",
    transcript_markdown: null,
    featured: false,
    published: true,
    created_at: "2026-06-01T00:00:00Z",
  }
}

const FIRST = sermon("s-1", "Grace Alone")
const SECOND = sermon("s-2", "Faith Works")

let alertSpy: ReturnType<typeof vi.spyOn>
let confirmSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  approve = false
  actions.saveSermon.mockReset().mockResolvedValue({ ok: true, id: "new", slug: "x" })
  actions.deleteSermon.mockReset().mockResolvedValue({ ok: true })
  actions.previewVimeo.mockReset().mockResolvedValue({ ok: false, error: "Not a valid Vimeo URL" })
  refresh.mockReset()
  alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {})
  confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true)
})

afterEach(() => {
  expect(alertSpy).not.toHaveBeenCalled()
  expect(confirmSpy).not.toHaveBeenCalled()
  alertSpy.mockRestore()
  confirmSpy.mockRestore()
})

async function openNewForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "+ New Sermon" }))
  return screen.findByRole("form", { name: "New sermon" })
}

test("Delete opens a dialog that names the sermon, and Keep sermon sends nothing", async () => {
  const user = userEvent.setup()
  render(<SermonsAdminClient sermons={[FIRST, SECOND]} />)

  const trigger = screen.getByRole("button", { name: "Delete Grace Alone" })
  await user.click(trigger)
  const dialog = await screen.findByRole("alertdialog")
  const titleId = dialog.getAttribute("aria-labelledby")!
  expect(document.getElementById(titleId)!.textContent).toBe("Delete “Grace Alone”?")

  await user.click(within(dialog).getByRole("button", { name: "Keep sermon" }))
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
  expect(actions.deleteSermon).not.toHaveBeenCalled()
  await waitFor(() => expect(document.activeElement).toBe(trigger))
})

test("Delete forever deletes once, removes the row and moves focus to the next Delete button", async () => {
  const user = userEvent.setup()
  render(<SermonsAdminClient sermons={[FIRST, SECOND]} />)

  await user.click(screen.getByRole("button", { name: "Delete Grace Alone" }))
  const dialog = await screen.findByRole("alertdialog")
  await user.click(within(dialog).getByRole("button", { name: "Delete forever" }))

  await waitFor(() => expect(screen.queryByText("Grace Alone")).toBeNull())
  expect(actions.deleteSermon).toHaveBeenCalledTimes(1)
  expect(actions.deleteSermon).toHaveBeenCalledWith("s-1")
  expect(refresh).toHaveBeenCalledTimes(1)
  expect(await screen.findByText("Sermon deleted.")).toBeTruthy()
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Delete Faith Works" })
    )
  )
})

test("deleting the last sermon moves focus to + New Sermon", async () => {
  const user = userEvent.setup()
  render(<SermonsAdminClient sermons={[FIRST]} />)

  await user.click(screen.getByRole("button", { name: "Delete Grace Alone" }))
  const dialog = await screen.findByRole("alertdialog")
  await user.click(within(dialog).getByRole("button", { name: "Delete forever" }))

  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "+ New Sermon" }))
  )
})

test("a new sermon sends the same input as before", async () => {
  const user = userEvent.setup()
  render(<SermonsAdminClient sermons={[FIRST]} />)
  const form = await openNewForm(user)

  await user.type(within(form).getByLabelText("Title"), "Hope Rises")
  await user.type(within(form).getByLabelText("Speaker"), "Ann Lee")
  await user.type(within(form).getByLabelText("Series"), "Easter")
  const result = await agent.act({
    steps: [{ ref: "Sermon date", action: "setValue", args: ["2026-04-05"] }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  await user.type(within(form).getByLabelText("Scripture reference"), "John 20")
  await user.type(within(form).getByLabelText("Description"), "Desc")
  await user.type(within(form).getByLabelText("Transcript (markdown)"), "# Hi")
  await user.click(within(form).getByRole("checkbox", { name: "Featured" }))
  await user.click(within(form).getByRole("checkbox", { name: "Published" }))
  await user.click(within(form).getByRole("button", { name: "Create sermon" }))

  await waitFor(() => expect(actions.saveSermon).toHaveBeenCalledTimes(1))
  expect(actions.saveSermon.mock.calls[0][0]).toStrictEqual({
    title: "Hope Rises",
    speaker: "Ann Lee",
    series: "Easter",
    sermon_date: "2026-04-05",
    video_url: "",
    description: "Desc",
    scripture_reference: "John 20",
    transcript_markdown: "# Hi",
    featured: true,
    published: false,
  })
  expect(refresh).toHaveBeenCalledTimes(1)
  expect(await screen.findByText("Sermon saved.")).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("form")).toBeNull())
})

test("an edit sends the id and the stored date unchanged", async () => {
  const user = userEvent.setup()
  render(<SermonsAdminClient sermons={[FIRST]} />)

  await user.click(screen.getByRole("button", { name: "Edit Grace Alone" }))
  const form = await screen.findByRole("form", { name: "Edit sermon" })
  await user.click(within(form).getByRole("button", { name: "Save changes" }))

  await waitFor(() => expect(actions.saveSermon).toHaveBeenCalledTimes(1))
  expect(actions.saveSermon.mock.calls[0][0]).toStrictEqual({
    id: "s-1",
    title: "Grace Alone",
    speaker: "Pastor Joe",
    series: "Ephesians",
    sermon_date: "2026-06-01",
    video_url: "",
    description: "About grace",
    scripture_reference: "Ephesians 2:8",
    transcript_markdown: "",
    featured: false,
    published: true,
  })
})

test("a session-ended result on save shows the session notice and keeps the typed values", async () => {
  actions.saveSermon.mockResolvedValue({ ok: false, reason: "session-ended" })
  const user = userEvent.setup()
  render(<SermonsAdminClient sermons={[FIRST]} />)
  await user.click(screen.getByRole("button", { name: "Edit Grace Alone" }))
  const form = await screen.findByRole("form", { name: "Edit sermon" })

  const title = within(form).getByLabelText<HTMLInputElement>("Title")
  await user.clear(title)
  await user.type(title, "Changed title")
  await user.click(within(form).getByRole("button", { name: "Save changes" }))

  const notice = await screen.findByText(/Your session ended\./)
  expect(notice.closest('[role="alert"]')).toBeTruthy()
  expect(screen.getByRole("link", { name: "Sign in again." }).getAttribute("href")).toBe(
    "/admin/login?redirect=%2Fadmin%2Fsermons"
  )
  expect(within(form).getByLabelText<HTMLInputElement>("Title").value).toBe("Changed title")
  expect(refresh).not.toHaveBeenCalled()
})

test("a session-ended result on delete shows the session notice and keeps the row", async () => {
  actions.deleteSermon.mockResolvedValue({ ok: false, reason: "session-ended" })
  const user = userEvent.setup()
  render(<SermonsAdminClient sermons={[FIRST]} />)

  await user.click(screen.getByRole("button", { name: "Delete Grace Alone" }))
  const dialog = await screen.findByRole("alertdialog")
  await user.click(within(dialog).getByRole("button", { name: "Delete forever" }))

  expect(await screen.findByText(/Your session ended\./)).toBeTruthy()
  expect(screen.getByText("Grace Alone")).toBeTruthy()
})

test("a thrown error shows its text in a toast, not the session notice", async () => {
  actions.saveSermon.mockRejectedValue(new Error("Not authorized"))
  const user = userEvent.setup()
  render(<SermonsAdminClient sermons={[FIRST]} />)
  await user.click(screen.getByRole("button", { name: "Edit Grace Alone" }))
  const form = await screen.findByRole("form", { name: "Edit sermon" })
  await user.click(within(form).getByRole("button", { name: "Save changes" }))

  expect(await screen.findByText("Not authorized")).toBeTruthy()
  expect(screen.queryByText(/Your session ended\./)).toBeNull()
})

test("another save error shows the error text in a toast and keeps the form", async () => {
  actions.saveSermon.mockRejectedValue(new Error("Insert failed: duplicate"))
  const user = userEvent.setup()
  render(<SermonsAdminClient sermons={[FIRST]} />)
  await user.click(screen.getByRole("button", { name: "Edit Grace Alone" }))
  const form = await screen.findByRole("form", { name: "Edit sermon" })
  await user.click(within(form).getByRole("button", { name: "Save changes" }))

  expect(await screen.findByText("Insert failed: duplicate")).toBeTruthy()
  expect(screen.getByRole("form", { name: "Edit sermon" })).toBeTruthy()
})

test("an agent can find and fill every field, and delete needs a person", async () => {
  const user = userEvent.setup()
  render(<SermonsAdminClient sermons={[FIRST]} />)
  await openNewForm(user)

  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of [
    "Title",
    "Speaker",
    "Series",
    "Sermon date",
    "Scripture reference",
    "Vimeo URL",
    "Description",
    "Transcript (markdown)",
    "Featured",
    "Published",
    "Create sermon",
    "Cancel",
    "Edit Grace Alone",
    "Delete Grace Alone",
  ]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }

  const result = await agent.act({
    steps: [
      { ref: "Title", action: "setValue", args: ["Agent sermon"] },
      { ref: "Speaker", action: "setValue", args: ["Agent"] },
      { ref: "Sermon date", action: "setValue", args: ["2026-05-03"] },
      { ref: "Featured", action: "setChecked", args: [true] },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect(screen.getByLabelText<HTMLInputElement>("Title").value).toBe("Agent sermon")
  expect(
    screen.getByRole("checkbox", { name: "Featured" }).getAttribute("aria-checked")
  ).toBe("true")

  const remove = {
    steps: [{ ref: "Delete Grace Alone", action: "press", args: ["Delete forever"] }],
  }
  expect((await agent.act(remove)).ok).toBe(false)
  expect(actions.deleteSermon).not.toHaveBeenCalled()
  approve = true
  const removed = await agent.act(remove)
  expect(removed.ok, removed.error?.message).toBe(true)
  await waitFor(() => expect(actions.deleteSermon).toHaveBeenCalledTimes(1))
})

test("deleting the last sermon while the form is open moves focus to the form heading", async () => {
  const user = userEvent.setup()
  render(<SermonsAdminClient sermons={[FIRST]} />)
  await openNewForm(user)

  await user.click(screen.getByRole("button", { name: "Delete Grace Alone" }))
  const dialog = await screen.findByRole("alertdialog")
  await user.click(within(dialog).getByRole("button", { name: "Delete forever" }))

  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "New sermon" }))
  )
})

test("a session-ended result on the Vimeo lookup shows the session notice", async () => {
  actions.previewVimeo.mockResolvedValue({ ok: false, reason: "session-ended" })
  const user = userEvent.setup()
  render(<SermonsAdminClient sermons={[FIRST]} />)
  const form = await openNewForm(user)

  await user.type(within(form).getByLabelText("Vimeo URL"), "https://vimeo.com/123")
  await user.tab()

  expect(await screen.findByText(/Your session ended\./)).toBeTruthy()
  expect(actions.previewVimeo).toHaveBeenCalledWith("https://vimeo.com/123")
  expect(screen.queryByText("Looking up Vimeo metadata…")).toBeNull()
})

test("a successful save after a session-ended result hides the session notice", async () => {
  actions.saveSermon
    .mockResolvedValueOnce({ ok: false, reason: "session-ended" })
    .mockResolvedValueOnce({ ok: true, id: "s-1", slug: "x" })
  const user = userEvent.setup()
  render(<SermonsAdminClient sermons={[FIRST]} />)
  await user.click(screen.getByRole("button", { name: "Edit Grace Alone" }))
  const form = await screen.findByRole("form", { name: "Edit sermon" })

  await user.click(within(form).getByRole("button", { name: "Save changes" }))
  expect(await screen.findByText(/Your session ended\./)).toBeTruthy()
  await user.click(within(form).getByRole("button", { name: "Save changes" }))

  expect(await screen.findByText("Sermon saved.")).toBeTruthy()
  expect(screen.queryByText(/Your session ended\./)).toBeNull()
})

test("a successful delete after a session-ended result hides the session notice", async () => {
  actions.deleteSermon
    .mockResolvedValueOnce({ ok: false, reason: "session-ended" })
    .mockResolvedValueOnce({ ok: true })
  const user = userEvent.setup()
  render(<SermonsAdminClient sermons={[FIRST, SECOND]} />)

  for (let attempt = 0; attempt < 2; attempt++) {
    await user.click(screen.getByRole("button", { name: "Delete Grace Alone" }))
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: "Delete forever" }))
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
  }

  await waitFor(() => expect(screen.queryByText("Grace Alone")).toBeNull())
  expect(screen.queryByText(/Your session ended\./)).toBeNull()
})

test("Edit buttons are disabled while a save runs", async () => {
  let finish: (value: unknown) => void = () => {}
  actions.saveSermon.mockReturnValue(new Promise((resolve) => (finish = resolve)))
  const user = userEvent.setup()
  render(<SermonsAdminClient sermons={[FIRST, SECOND]} />)
  await user.click(screen.getByRole("button", { name: "Edit Grace Alone" }))
  const form = await screen.findByRole("form", { name: "Edit sermon" })

  await user.click(within(form).getByRole("button", { name: "Save changes" }))
  const otherEdit = screen.getByRole("button", { name: "Edit Faith Works" })
  await waitFor(() => expect(otherEdit.hasAttribute("disabled")).toBe(true))
  await user.click(otherEdit)
  expect(within(form).getByLabelText<HTMLInputElement>("Title").value).toBe("Grace Alone")

  finish({ ok: true, id: "s-1", slug: "x" })
  await waitFor(() => expect(screen.queryByRole("form")).toBeNull())
  expect(screen.getByRole("button", { name: "Edit Faith Works" }).hasAttribute("disabled")).toBe(
    false
  )
})
