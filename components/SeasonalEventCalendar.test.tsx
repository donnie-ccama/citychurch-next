import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { expect, test } from "vitest"

import type { SeasonEvent } from "@/lib/seasonal-events"
import { FocusMonthHero, WholeSeasonCalendar } from "./SeasonalEventCalendar"

const base = {
  sortTime: "10:00",
  description: "A description",
  location: "Citychurch",
  image: "/images/test.webp",
  imageAlt: "",
  category: "Gathering",
  recurring: false,
  featured: false,
} as const

const events: SeasonEvent[] = [
  { ...base, id: "oct", title: "Harvest Night", date: "2026-10-14", time: "6 PM", href: "/harvest", actionLabel: "Plan your visit" },
  { ...base, id: "nov", title: "Thanks Lunch", date: "2026-11-12", time: "12 PM" },
]

const today = "2026-10-05"

function setup() {
  return render(<FocusMonthHero events={events} initialMonth={9} todayIso={today} />)
}

test("exactly one month is pressed and a press on it keeps it pressed", async () => {
  const user = userEvent.setup()
  setup()
  const group = screen.getByRole("group", { name: "Choose a month" })
  const pressed = () => within(group).getAllByRole("button", { pressed: true })
  expect(pressed().map((b) => b.textContent)).toEqual(["October"])

  await user.click(within(group).getByRole("button", { name: "October" }))
  expect(pressed().map((b) => b.textContent)).toEqual(["October"])
})

test("a month change shows that month", async () => {
  const user = userEvent.setup()
  setup()
  const group = screen.getByRole("group", { name: "Choose a month" })
  expect(screen.getByLabelText("October 2026 event calendar")).toBeTruthy()
  await user.click(within(group).getByRole("button", { name: "November" }))
  expect(screen.getByLabelText("November 2026 event calendar")).toBeTruthy()
  expect(screen.queryByLabelText("October 2026 event calendar")).toBeNull()
  expect(within(group).getAllByRole("button", { pressed: true }).map((b) => b.textContent)).toEqual(["November"])
})

test("the today cell keeps its label", () => {
  setup()
  expect(screen.getByLabelText("5, today")).toBeTruthy()
})

test("the popover opens on the event day and Escape closes it with focus on the day", async () => {
  const user = userEvent.setup()
  setup()
  const day = screen.getByRole("button", { name: /Harvest Night, 6 PM/ })
  expect(screen.queryByRole("status")).toBeNull()
  await user.click(day)
  const popover = await screen.findByRole("dialog")
  expect(within(popover).getByRole("link", { name: /Plan your visit/ }).getAttribute("href")).toBe("/harvest")
  expect(day.getAttribute("aria-expanded")).toBe("true")
  expect(screen.queryByRole("status")).toBeNull()

  await user.keyboard("{Escape}")
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  expect(document.activeElement).toBe(day)
})

test("an agent can find the month picker and change the month", async () => {
  const agent = createAgent({ allow: () => true })
  setup()
  const entries = agent.snapshot().filter((e) => !e.offPage && e.component !== "closed")
  for (const e of entries) expect(e.label, `${e.component} has no name`).toBeTruthy()
  expect(entries.map((e) => e.label)).toContain("Choose a month")
  const result = await agent.act({
    steps: [{ ref: "Choose a month", action: "setValue", args: [["10"]] }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect(screen.getByLabelText("November 2026 event calendar")).toBeTruthy()
})

function setupWhole() {
  return render(<WholeSeasonCalendar events={events} todayIso={today} />)
}

test("whole season: the popover opens on an event day and Escape closes it with focus on the day", async () => {
  const user = userEvent.setup()
  setupWhole()
  const day = screen.getByRole("button", { name: /Harvest Night, 6 PM/ })
  await user.click(day)
  const popover = await screen.findByRole("dialog")
  expect(within(popover).getByRole("link", { name: /Plan your visit/ })).toBeTruthy()
  await user.keyboard("{Escape}")
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  expect(document.activeElement).toBe(day)
})

test("whole season: opening a day in a second month closes the first popover", async () => {
  const user = userEvent.setup()
  setupWhole()
  const october = screen.getByRole("button", { name: /Harvest Night, 6 PM/ })
  const november = screen.getByRole("button", { name: /Thanks Lunch, 12 PM/ })
  await user.click(october)
  await screen.findByRole("dialog")
  await user.click(november)
  await waitFor(() => {
    const dialogs = screen.getAllByRole("dialog")
    expect(dialogs).toHaveLength(1)
    expect(within(dialogs[0]).getByText("Thanks Lunch")).toBeTruthy()
  })
  expect(october.getAttribute("aria-expanded")).toBe("false")
  expect(november.getAttribute("aria-expanded")).toBe("true")
})
