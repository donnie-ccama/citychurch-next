import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { expect, test, vi } from "vitest"

import ErrorPage from "./error"

const secret = new Error("db password leaked")

test("Try again calls retry", async () => {
  const retry = vi.fn()
  vi.spyOn(console, "error").mockImplementation(() => {})
  render(<ErrorPage error={secret} retry={retry} />)
  await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }))
  expect(retry).toHaveBeenCalledTimes(1)
})

test("shows one h1 and never the raw error message", () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  render(<ErrorPage error={secret} retry={() => {}} />)
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1)
  expect(document.body.textContent).not.toContain("db password")
})

test("an agent can find Try again by name", () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  const agent = createAgent({ allow: () => true })
  render(<ErrorPage error={secret} retry={() => {}} />)
  const labels = agent.snapshot().map((entry) => entry.label)
  expect(labels).toContain("Try again")
})
