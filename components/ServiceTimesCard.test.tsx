import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { expect, test } from "vitest"

import { SUNDAY_TIMES } from "@/lib/service-times"
import ServiceTimesCard from "./ServiceTimesCard"

test("the trigger toggles the panel and aria-expanded", async () => {
  const user = userEvent.setup()
  render(<ServiceTimesCard />)
  const trigger = screen.getByRole("button", { name: /service times/i })
  expect(trigger.getAttribute("aria-expanded")).toBe("false")
  expect(screen.queryByText("Plan Your Visit →")).toBeNull()

  await user.click(trigger)
  expect(trigger.getAttribute("aria-expanded")).toBe("true")
  expect(screen.queryByText("Plan Your Visit →")).not.toBeNull()

  await user.click(trigger)
  expect(trigger.getAttribute("aria-expanded")).toBe("false")
})

test("the Sunday times come from lib/service-times", async () => {
  const user = userEvent.setup()
  render(<ServiceTimesCard />)
  await user.click(screen.getByRole("button", { name: /service times/i }))
  expect(screen.getByText(SUNDAY_TIMES.breakfast)).not.toBeNull()
  expect(screen.getByText(SUNDAY_TIMES.worshipEnglish)).not.toBeNull()
  expect(screen.getByText(SUNDAY_TIMES.worshipSpanish)).not.toBeNull()
})

test("an agent can find and open the card by name", async () => {
  const agent = createAgent({ allow: () => true })
  render(<ServiceTimesCard />)
  const entries = agent.snapshot().filter((e) => !e.offPage && e.component !== "closed")
  for (const e of entries) expect(e.label, `${e.component} has no name`).toBeTruthy()
  expect(entries.map((e) => e.label)).toContain("Service Times")
  const result = await agent.act({
    steps: [{ ref: "Service Times", action: "press" }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect(
    screen.getByRole("button", { name: /service times/i }).getAttribute("aria-expanded")
  ).toBe("true")
})
