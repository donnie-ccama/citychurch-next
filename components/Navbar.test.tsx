import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { beforeEach, expect, test, vi } from "vitest"
import Navbar from "./Navbar"

let pathname = "/"
vi.mock("next/navigation", () => ({ usePathname: () => pathname }))

const agent = createAgent()

beforeEach(() => {
  pathname = "/"
})

function trigger() {
  return screen.getByRole("button", { name: "Open menu" })
}

async function openDrawer() {
  await userEvent.click(trigger())
  return screen.findByRole("dialog", { name: "Menu" })
}

test("the menu trigger reports open and closed with aria-expanded", async () => {
  render(<Navbar />)
  expect(trigger().getAttribute("aria-expanded")).toBe("false")
  await openDrawer()
  expect(trigger().getAttribute("aria-expanded")).toBe("true")
})

test("Escape closes the drawer and returns focus to the trigger", async () => {
  render(<Navbar />)
  await openDrawer()
  await userEvent.keyboard("{Escape}")
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  expect(trigger().getAttribute("aria-expanded")).toBe("false")
  await waitFor(() => expect(document.activeElement).toBe(trigger()))
})

test("a link press closes the drawer", async () => {
  render(<Navbar />)
  const dialog = await openDrawer()
  await userEvent.click(within(dialog).getByRole("link", { name: "Events" }))
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
})

test("the link for the current path has aria-current=page", async () => {
  pathname = "/events/christmas"
  render(<Navbar />)
  const main = screen.getByRole("navigation", { name: "Main" })
  expect(
    within(main).getByRole("link", { name: "Events" }).getAttribute("aria-current")
  ).toBe("page")
  expect(
    within(main).getByRole("link", { name: "Home" }).hasAttribute("aria-current")
  ).toBe(false)

  const dialog = await openDrawer()
  expect(
    within(dialog).getByRole("link", { name: "Events" }).getAttribute("aria-current")
  ).toBe("page")
})

test("Home is current only on the home page", () => {
  pathname = "/"
  render(<Navbar />)
  const main = screen.getByRole("navigation", { name: "Main" })
  expect(
    within(main).getByRole("link", { name: "Home" }).getAttribute("aria-current")
  ).toBe("page")
  expect(
    within(main).getByRole("link", { name: "Events" }).hasAttribute("aria-current")
  ).toBe(false)
})

test("an agent can find and open the menu", async () => {
  render(<Navbar />)

  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of ["Main", "Open menu"]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }

  const result = await agent.act({
    steps: [{ ref: "Open menu", action: "press" }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect(await screen.findByRole("dialog", { name: "Menu" })).toBeTruthy()
})
