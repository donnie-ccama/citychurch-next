import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { expect, test } from "vitest"

import SummerMissionFAQ from "./SummerMissionFAQ"

const items = [
  { question: "Is my gift tax deductible?", answer: "Yes, it is." },
  { question: "Where does the money go?", answer: "To the kids." },
  { question: "Can I give monthly?", answer: "Yes, you can." },
]

test("every trigger has aria-expanded, the first starts open, one at a time", async () => {
  const user = userEvent.setup()
  render(<SummerMissionFAQ items={items} />)
  const triggers = screen
    .getAllByRole("button")
    .filter((el) => el.hasAttribute("aria-expanded"))
  expect(triggers).toHaveLength(3)
  expect(triggers[0].getAttribute("aria-expanded")).toBe("true")
  expect(triggers[1].getAttribute("aria-expanded")).toBe("false")

  await user.click(triggers[1])
  expect(triggers[1].getAttribute("aria-expanded")).toBe("true")
  expect(triggers[0].getAttribute("aria-expanded")).toBe("false")
  await user.click(triggers[1])
  expect(triggers[1].getAttribute("aria-expanded")).toBe("false")
})

test("shows the open answer and each trigger sits in a level 3 heading", () => {
  render(<SummerMissionFAQ items={items} />)
  expect(screen.queryByText("Yes, it is.")).not.toBeNull()
  expect(screen.queryByText("To the kids.")).toBeNull()
  expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(3)
})

test("an agent can find every question by name", () => {
  const agent = createAgent({ allow: () => true })
  render(<SummerMissionFAQ items={items} />)
  const entries = agent.snapshot().filter((e) => !e.offPage && e.component !== "closed")
  for (const e of entries) expect(e.label, `${e.component} has no name`).toBeTruthy()
  expect(entries.map((e) => e.label)).toContain("Common questions")
})
