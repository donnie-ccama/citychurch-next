import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, beforeEach, expect, type MockInstance, test, vi } from "vitest"
import MediaAdminPage from "./page"

let approve = false
const agent = createAgent({ allow: (step) => !step.confirm || approve })

let alertSpy: ReturnType<typeof vi.spyOn>
let confirmSpy: ReturnType<typeof vi.spyOn>
let logSpy: MockInstance<typeof console.log>
let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  approve = false
  fetchMock = vi.fn()
  vi.stubGlobal("fetch", fetchMock)
  alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {})
  confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true)
  logSpy = vi.spyOn(console, "log").mockImplementation(() => {})
})

afterEach(() => {
  expect(alertSpy).not.toHaveBeenCalled()
  expect(confirmSpy).not.toHaveBeenCalled()
  expect(fetchMock).not.toHaveBeenCalled()
  alertSpy.mockRestore()
  confirmSpy.mockRestore()
  logSpy.mockRestore()
  vi.unstubAllGlobals()
})

function deletes() {
  return logSpy.mock.calls.filter(([message]) => message === "Media item deleted:")
}

async function openNewForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "+ New Media" }))
  return screen.findByRole("form", { name: "Create New Media" })
}

test("Delete opens a dialog that names the item, and Keep item removes nothing", async () => {
  const user = userEvent.setup()
  render(<MediaAdminPage />)

  const trigger = screen.getByRole("button", { name: "Delete Prayer Guide Video" })
  await user.click(trigger)
  const dialog = await screen.findByRole("alertdialog")
  const titleId = dialog.getAttribute("aria-labelledby")!
  expect(document.getElementById(titleId)!.textContent).toBe("Delete “Prayer Guide Video”?")

  await user.click(within(dialog).getByRole("button", { name: "Keep item" }))
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
  expect(deletes()).toHaveLength(0)
  expect(screen.getByText("Prayer Guide Video")).toBeTruthy()
  await waitFor(() => expect(document.activeElement).toBe(trigger))
})

test("Delete forever removes the item once and moves focus to the next Delete button", async () => {
  const user = userEvent.setup()
  render(<MediaAdminPage />)

  await user.click(screen.getByRole("button", { name: "Delete Prayer Guide Video" }))
  const dialog = await screen.findByRole("alertdialog")
  await user.click(within(dialog).getByRole("button", { name: "Delete forever" }))

  await waitFor(() => expect(screen.queryByText("Prayer Guide Video")).toBeNull())
  expect(deletes()).toStrictEqual([["Media item deleted:", "2"]])
  expect(await screen.findByText("Media item deleted.")).toBeTruthy()
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Delete Spiritual Growth Podcast" })
    )
  )
})

test("deleting the last item moves focus to + New Media", async () => {
  const user = userEvent.setup()
  render(<MediaAdminPage />)

  for (const title of ["Sunday Service - March 3", "Prayer Guide Video", "Spiritual Growth Podcast"]) {
    await user.click(screen.getByRole("button", { name: `Delete ${title}` }))
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: "Delete forever" }))
    await waitFor(() => expect(screen.queryByText(title)).toBeNull())
  }

  expect(screen.getByText("No media items yet. Upload your first one!")).toBeTruthy()
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "+ New Media" }))
  )
})

test("a new item keeps the same fields and values as before", async () => {
  const user = userEvent.setup()
  render(<MediaAdminPage />)
  const form = await openNewForm(user)

  await user.type(within(form).getByLabelText("Title"), "Easter Photos")
  const result = await agent.act({
    steps: [{ ref: "Type", action: "setValue", args: ["podcast"] }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  await user.type(within(form).getByLabelText("URL"), "https://example.com/a")
  await user.type(within(form).getByLabelText("Thumbnail URL"), "https://example.com/t")
  await user.type(within(form).getByLabelText("Description"), "Spring")
  await user.click(within(form).getByRole("button", { name: "Save Media" }))

  await waitFor(() => expect(screen.queryByRole("form")).toBeNull())
  const created = logSpy.mock.calls.find(([message]) => message === "Media item created:")
  expect(created?.[1]).toStrictEqual({
    id: "4",
    title: "Easter Photos",
    media_type: "podcast",
    url: "https://example.com/a",
    thumbnail_url: "https://example.com/t",
    description: "Spring",
    created_at: new Date().toISOString().split("T")[0],
  })
  const row = screen.getByText("Easter Photos").closest("tr")!
  expect(within(row).getByText("Podcast")).toBeTruthy()
  expect(await screen.findByText("Media item saved.")).toBeTruthy()
})

test("an empty thumbnail URL is saved as null", async () => {
  const user = userEvent.setup()
  render(<MediaAdminPage />)
  const form = await openNewForm(user)

  await user.type(within(form).getByLabelText("Title"), "Clip")
  await user.type(within(form).getByLabelText("URL"), "https://example.com/c")
  await user.click(within(form).getByRole("button", { name: "Save Media" }))

  await waitFor(() => expect(screen.queryByRole("form")).toBeNull())
  const created = logSpy.mock.calls.find(([message]) => message === "Media item created:")
  expect(created?.[1]).toMatchObject({ media_type: "photo", thumbnail_url: null, description: "" })
})

test("an agent can find and fill every field, and delete needs a person", async () => {
  const user = userEvent.setup()
  render(<MediaAdminPage />)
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
    "Type",
    "URL",
    "Thumbnail URL",
    "Description",
    "Save Media",
    "Cancel",
    "Delete Prayer Guide Video",
  ]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }

  const result = await agent.act({
    steps: [
      { ref: "Title", action: "setValue", args: ["Agent media"] },
      { ref: "Type", action: "setValue", args: ["training_video"] },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect(screen.getByLabelText<HTMLInputElement>("Title").value).toBe("Agent media")

  const remove = {
    steps: [{ ref: "Delete Prayer Guide Video", action: "press", args: ["Delete forever"] }],
  }
  expect((await agent.act(remove)).ok).toBe(false)
  expect(deletes()).toHaveLength(0)
  approve = true
  const removed = await agent.act(remove)
  expect(removed.ok, removed.error?.message).toBe(true)
  await waitFor(() => expect(deletes()).toHaveLength(1))
})
