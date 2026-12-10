import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, beforeEach, expect, type MockInstance, test, vi } from "vitest"
import MinistriesAdminPage from "./page"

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
  return logSpy.mock.calls.filter(([message]) => message === "Ministry deleted:")
}

async function openNewForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "+ New Ministry" }))
  return screen.findByRole("form", { name: "Create New Ministry" })
}

test("Delete opens a dialog that names the ministry, and Keep ministry removes nothing", async () => {
  const user = userEvent.setup()
  render(<MinistriesAdminPage />)

  const trigger = screen.getByRole("button", { name: "Delete Youth Group Meeting" })
  await user.click(trigger)
  const dialog = await screen.findByRole("alertdialog")
  const titleId = dialog.getAttribute("aria-labelledby")!
  expect(document.getElementById(titleId)!.textContent).toBe("Delete “Youth Group Meeting”?")

  await user.click(within(dialog).getByRole("button", { name: "Keep ministry" }))
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
  expect(deletes()).toHaveLength(0)
  expect(screen.getByText("Youth Group Meeting")).toBeTruthy()
  await waitFor(() => expect(document.activeElement).toBe(trigger))
})

test("Delete forever removes the ministry once and moves focus to the next Delete button", async () => {
  const user = userEvent.setup()
  render(<MinistriesAdminPage />)

  await user.click(screen.getByRole("button", { name: "Delete Community Outreach" }))
  const dialog = await screen.findByRole("alertdialog")
  await user.click(within(dialog).getByRole("button", { name: "Delete forever" }))

  await waitFor(() => expect(screen.queryByText("Community Outreach")).toBeNull())
  expect(deletes()).toStrictEqual([["Ministry deleted:", "3"]])
  expect(await screen.findByText("Ministry deleted.")).toBeTruthy()
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Delete Youth Group Meeting" })
    )
  )
})

test("deleting the last ministry moves focus to + New Ministry", async () => {
  const user = userEvent.setup()
  render(<MinistriesAdminPage />)

  for (const title of ["Sunday Service", "Youth Group Meeting", "Community Outreach"]) {
    await user.click(screen.getByRole("button", { name: `Delete ${title}` }))
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: "Delete forever" }))
    await waitFor(() => expect(screen.queryByText(title)).toBeNull())
  }

  expect(screen.getByText("No ministries yet. Create your first one!")).toBeTruthy()
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "+ New Ministry" }))
  )
})

test("a new ministry keeps the same fields, date and time formats as before", async () => {
  const user = userEvent.setup()
  render(<MinistriesAdminPage />)
  const form = await openNewForm(user)

  await user.type(within(form).getByLabelText("Title"), "Prayer Night")
  const result = await agent.act({
    steps: [
      { ref: "Date", action: "setValue", args: ["2026-12-24"] },
      { ref: "Time", action: "setValue", args: ["18:30"] },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  await user.type(within(form).getByLabelText("Location"), "Chapel")
  await user.type(within(form).getByLabelText("Description"), "Pray")
  await user.type(
    within(form).getByLabelText("Registration URL (Google Form)"),
    "https://forms.google.com/x"
  )
  await user.click(within(form).getByRole("checkbox", { name: "Featured ministry" }))
  await user.click(within(form).getByRole("checkbox", { name: "Active ministry" }))
  await user.click(within(form).getByRole("button", { name: "Save Ministry" }))

  await waitFor(() => expect(screen.queryByRole("form")).toBeNull())
  const created = logSpy.mock.calls.find(([message]) => message === "Ministry created:")
  expect(created?.[1]).toStrictEqual({
    id: "4",
    title: "Prayer Night",
    event_date: "2026-12-24",
    event_time: "18:30",
    description: "Pray",
    location: "Chapel",
    registration_url: "https://forms.google.com/x",
    image_url: null,
    featured: true,
    active: false,
    created_at: new Date().toISOString().split("T")[0],
  })
  const row = screen.getByText("Prayer Night").closest("tr")!
  expect(within(row).getByText("2026-12-24")).toBeTruthy()
  expect(within(row).getByText("18:30")).toBeTruthy()
  expect(await screen.findByText("Ministry saved.")).toBeTruthy()
})

test("an agent can find and fill every field, and delete needs a person", async () => {
  const user = userEvent.setup()
  render(<MinistriesAdminPage />)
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
    "Date",
    "Time",
    "Location",
    "Description",
    "Registration URL (Google Form)",
    "Featured ministry",
    "Active ministry",
    "Save Ministry",
    "Cancel",
    "Delete Sunday Service",
  ]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }

  const result = await agent.act({
    steps: [
      { ref: "Title", action: "setValue", args: ["Agent ministry"] },
      { ref: "Location", action: "setValue", args: ["Hall"] },
      { ref: "Featured ministry", action: "setChecked", args: [true] },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect(screen.getByLabelText<HTMLInputElement>("Title").value).toBe("Agent ministry")
  expect(
    screen.getByRole("checkbox", { name: "Featured ministry" }).getAttribute("aria-checked")
  ).toBe("true")

  const remove = {
    steps: [{ ref: "Delete Sunday Service", action: "press", args: ["Delete forever"] }],
  }
  expect((await agent.act(remove)).ok).toBe(false)
  expect(deletes()).toHaveLength(0)
  approve = true
  const removed = await agent.act(remove)
  expect(removed.ok, removed.error?.message).toBe(true)
  await waitFor(() => expect(deletes()).toHaveLength(1))
})
