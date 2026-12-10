import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { expect, test } from "vitest"

import GuidingPrinciples from "./GuidingPrinciples"

test("every trigger has aria-expanded and one panel opens at a time", async () => {
  const user = userEvent.setup()
  render(<GuidingPrinciples />)
  const triggers = screen
    .getAllByRole("button")
    .filter((el) => el.hasAttribute("aria-expanded"))
  expect(triggers).toHaveLength(12)
  for (const t of triggers) expect(t.getAttribute("aria-expanded")).toBe("false")

  await user.click(triggers[0])
  expect(triggers[0].getAttribute("aria-expanded")).toBe("true")
  await user.click(triggers[2])
  expect(triggers[2].getAttribute("aria-expanded")).toBe("true")
  expect(triggers[0].getAttribute("aria-expanded")).toBe("false")
  await user.click(triggers[2])
  expect(triggers[2].getAttribute("aria-expanded")).toBe("false")
})

test("closed answers stay in the page text", () => {
  render(<GuidingPrinciples />)
  expect(document.body.textContent).toContain("Any dirt or mess can be cleaned up")
})

test("each trigger sits in a level 3 heading", () => {
  render(<GuidingPrinciples />)
  expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(12)
})

test("an agent can find every principle by name", () => {
  const agent = createAgent({ allow: () => true })
  render(<GuidingPrinciples />)
  const entries = agent.snapshot().filter((e) => !e.offPage && e.component !== "closed")
  for (const e of entries) expect(e.label, `${e.component} has no name`).toBeTruthy()
  expect(entries.map((e) => e.label)).toContain("Our guiding principles")
})
