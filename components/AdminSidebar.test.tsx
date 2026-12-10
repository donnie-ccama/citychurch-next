import { render, screen, within } from "@testing-library/react"
import { createAgent } from "@ui-sdk/react/agent"
import { beforeEach, expect, test, vi } from "vitest"
import AdminSidebar from "./AdminSidebar"

let pathname = "/admin"
vi.mock("next/navigation", () => ({ usePathname: () => pathname }))
vi.mock("@/app/admin/actions", () => ({ signOut: async () => {} }))

const agent = createAgent()

beforeEach(() => {
  pathname = "/admin"
})

function nav() {
  return screen.getByRole("navigation", { name: "Admin" })
}

function currentLinks() {
  return within(nav())
    .getAllByRole("link")
    .filter((link) => link.getAttribute("aria-current") === "page")
    .map((link) => link.textContent)
}

test("a nested path marks only its section as current", () => {
  pathname = "/admin/blog/123/edit"
  render(<AdminSidebar userEmail="a@b.c" />)
  expect(currentLinks()).toEqual(["Blog Posts"])
})

test("the dashboard is current only on /admin", () => {
  render(<AdminSidebar userEmail="a@b.c" />)
  expect(currentLinks()).toEqual(["Dashboard"])
})

test("an agent can find the admin menu", () => {
  render(<AdminSidebar userEmail="a@b.c" />)
  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  expect(components.map((entry) => entry.label)).toContain("Admin")
})
