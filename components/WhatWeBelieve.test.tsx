import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { expect, test } from "vitest"

import WhatWeBelieve from "./WhatWeBelieve"

test("every trigger has aria-expanded and one panel opens at a time", async () => {
  const user = userEvent.setup()
  render(<WhatWeBelieve />)
  const triggers = screen
    .getAllByRole("button")
    .filter((el) => el.hasAttribute("aria-expanded"))
  expect(triggers).toHaveLength(5)
  for (const t of triggers) expect(t.getAttribute("aria-expanded")).toBe("false")

  await user.click(triggers[0])
  expect(triggers[0].getAttribute("aria-expanded")).toBe("true")
  await user.click(triggers[1])
  expect(triggers[1].getAttribute("aria-expanded")).toBe("true")
  expect(triggers[0].getAttribute("aria-expanded")).toBe("false")
  await user.click(triggers[1])
  expect(triggers[1].getAttribute("aria-expanded")).toBe("false")
})

test("closed answers stay in the page text", () => {
  render(<WhatWeBelieve />)
  expect(document.body.textContent).toContain("God sent His only son, Jesus")
})

test("each trigger sits in a level 3 heading", () => {
  render(<WhatWeBelieve />)
  expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(5)
})

test("an agent can find every belief by name", () => {
  const agent = createAgent({ allow: () => true })
  render(<WhatWeBelieve />)
  const entries = agent.snapshot().filter((e) => !e.offPage && e.component !== "closed")
  for (const e of entries) expect(e.label, `${e.component} has no name`).toBeTruthy()
  expect(entries.map((e) => e.label)).toContain("What we believe")
})
