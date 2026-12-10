import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { expect, test } from "vitest"

import DeliveryQueue from "./DeliveryQueue"

const jobs = [
  { id: "1", kind: "email", state: "pending", attempts: 0, last_error: null },
  { id: "2", kind: "sms", state: "review", attempts: 2, last_error: "Bad number" },
]

test("the trigger toggles the job list and aria-expanded", async () => {
  const user = userEvent.setup()
  render(<DeliveryQueue jobs={jobs} />)
  const trigger = screen.getByRole("button", {
    name: "Delivery queue (2 outstanding, up to 50 shown)",
  })
  expect(trigger.getAttribute("aria-expanded")).toBe("false")
  expect(screen.queryByText("email · pending · 0 attempts")).toBeNull()

  await user.click(trigger)
  expect(trigger.getAttribute("aria-expanded")).toBe("true")
  expect(screen.queryByText("email · pending · 0 attempts")).not.toBeNull()
  expect(screen.queryByText("sms · review · 2 attempts · Bad number")).not.toBeNull()

  await user.click(trigger)
  expect(trigger.getAttribute("aria-expanded")).toBe("false")
})

test("an empty queue shows a zero count", () => {
  render(<DeliveryQueue jobs={[]} />)
  expect(
    screen.queryByRole("button", { name: "Delivery queue (0 outstanding, up to 50 shown)" })
  ).not.toBeNull()
})

test("an agent can find and open the queue by name", async () => {
  const agent = createAgent({ allow: () => true })
  render(<DeliveryQueue jobs={jobs} />)
  const entries = agent.snapshot().filter((e) => !e.offPage && e.component !== "closed")
  for (const e of entries) expect(e.label, `${e.component} has no name`).toBeTruthy()
  const label = "Delivery queue (2 outstanding, up to 50 shown)"
  expect(entries.map((e) => e.label)).toContain(label)
  const result = await agent.act({ steps: [{ ref: label, action: "press" }] })
  expect(result.ok, result.error?.message).toBe(true)
  expect(screen.queryByText("email · pending · 0 attempts")).not.toBeNull()
})
