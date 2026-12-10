import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, beforeEach, expect, test, vi } from "vitest"

type CheckInInput = {
  token: string
  banquetId: string
  guests: number
  expectedTotal: number
  requestId: string
}

const { checkIn, refresh } = vi.hoisted(() => ({
  checkIn: vi.fn<(input: CheckInInput) => Promise<{ outcome: string }>>(),
  refresh: vi.fn(),
}))

vi.mock("@/app/check-in/actions", () => ({ checkInHousehold: checkIn }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }))

import ChristmasCheckInForm from "./ChristmasCheckInForm"

const agent = createAgent()
const UUID = /^[a-f0-9-]{36}$/

function renderForm(total = 1, approved = 4) {
  render(<ChristmasCheckInForm token="tok-1" banquetId="party-1" total={total} approved={approved} />)
}

function field() {
  return screen.getByLabelText<HTMLInputElement>("People arriving now")
}

function submitButton() {
  return screen.getByRole("button", { name: /Check in household|Retry this arrival|Saving…/ })
}

beforeEach(() => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true)
})

afterEach(() => {
  vi.restoreAllMocks()
  checkIn.mockReset()
  refresh.mockReset()
})

test("sends the exact request, with guests as a number", async () => {
  const user = userEvent.setup()
  checkIn.mockResolvedValue({ outcome: "saved" })
  renderForm(1, 4)
  expect(field().value).toBe("3")

  await user.clear(field())
  await user.type(field(), "2")
  await user.click(submitButton())

  expect(checkIn).toHaveBeenCalledTimes(1)
  const sent = checkIn.mock.calls[0][0]
  expect(sent).toEqual({
    token: "tok-1",
    banquetId: "party-1",
    guests: 2,
    expectedTotal: 1,
    requestId: expect.stringMatching(UUID),
  })
  expect(typeof sent.guests).toBe("number")
})

test("the count cannot go above the approved number still to arrive", async () => {
  const user = userEvent.setup()
  checkIn.mockResolvedValue({ outcome: "saved" })
  renderForm(1, 4)
  const control = field()
  const more = screen.getByRole("button", { name: "More people" })
  expect(more.hasAttribute("data-at-bound")).toBe(true)
  expect((more as HTMLButtonElement).disabled).toBe(true)

  await user.clear(control)
  await user.type(control, "9")
  await user.tab()
  expect(control.value).toBe("3")

  await user.click(submitButton())
  expect(checkIn.mock.calls[0][0].guests).toBe(3)
})

test("Enter after a count above the limit sends the limit", async () => {
  const user = userEvent.setup()
  checkIn.mockResolvedValue({ outcome: "saved" })
  renderForm(2, 4)
  await user.clear(field())
  await user.type(field(), "7{Enter}")
  await waitFor(() => expect(checkIn).toHaveBeenCalledTimes(1))
  expect(checkIn.mock.calls[0][0].guests).toBe(2)
})

test("a retry after 'unavailable' sends the same request and locks the count", async () => {
  const user = userEvent.setup()
  checkIn.mockResolvedValueOnce({ outcome: "unavailable" })
  renderForm(0, 3)

  await user.click(submitButton())
  expect(
    await screen.findByText("Check-in could not be confirmed. Retry to safely check whether it was saved.")
  ).toBeTruthy()
  expect(submitButton().textContent).toBe("Retry this arrival")
  expect(field().disabled).toBe(true)
  expect(refresh).not.toHaveBeenCalled()

  checkIn.mockResolvedValueOnce({ outcome: "saved" })
  await user.click(submitButton())
  expect(checkIn).toHaveBeenCalledTimes(2)
  expect(checkIn.mock.calls[1][0]).toBe(checkIn.mock.calls[0][0])
  expect(checkIn.mock.calls[1][0].requestId).toBe(checkIn.mock.calls[0][0].requestId)
  expect(refresh).toHaveBeenCalledTimes(1)
})

test("a retry after a thrown error sends the same request", async () => {
  const user = userEvent.setup()
  checkIn.mockRejectedValueOnce(new Error("network"))
  renderForm(0, 3)

  await user.click(submitButton())
  expect(
    await screen.findByText(
      "Connection interrupted. Retry with the same details to safely confirm this arrival."
    )
  ).toBeTruthy()
  expect(submitButton().textContent).toBe("Retry this arrival")
  expect(field().disabled).toBe(true)

  checkIn.mockResolvedValueOnce({ outcome: "already_saved" })
  await user.click(submitButton())
  expect(checkIn.mock.calls[1][0]).toBe(checkIn.mock.calls[0][0])
  expect(await screen.findByText("This arrival was already saved.")).toBeTruthy()
})

test("the button says Saving… while the request runs and ignores a second press", async () => {
  const user = userEvent.setup()
  let finish: (value: { outcome: string }) => void = () => {}
  checkIn.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
  renderForm(0, 2)

  await user.click(submitButton())
  expect(submitButton().textContent).toBe("Saving…")
  expect(field().disabled).toBe(true)
  await user.click(submitButton())
  expect(checkIn).toHaveBeenCalledTimes(1)

  finish({ outcome: "saved" })
  expect(await screen.findByText("Arrival saved. CRM delivery is queued.")).toBeTruthy()
})

test("offline makes no call and says so", async () => {
  const user = userEvent.setup()
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false)
  renderForm(0, 2)

  await user.click(submitButton())
  expect(checkIn).not.toHaveBeenCalled()
  expect(screen.getByRole("status").textContent).toBe(
    "You are offline. No check-in was submitted. Use the staff backup roster."
  )
})

test("'saved' shows the message and Record another arrival", async () => {
  const user = userEvent.setup()
  checkIn.mockResolvedValueOnce({ outcome: "saved" })
  renderForm(1, 4)

  await user.click(submitButton())
  const status = screen.getByRole("status")
  await waitFor(() => expect(status.textContent).toBe("Arrival saved. CRM delivery is queued."))
  expect(status.getAttribute("aria-live")).toBe("polite")
  expect(refresh).toHaveBeenCalledTimes(1)
  expect(field().disabled).toBe(true)

  await user.click(screen.getByRole("button", { name: "Record another arrival" }))
  expect(status.textContent).toBe("")
  expect(field().disabled).toBe(false)
  expect(field().value).toBe("3")
  expect(screen.queryByRole("button", { name: "Record another arrival" })).toBeNull()
})

test("a household with everyone arrived shows a status and no form", () => {
  renderForm(4, 4)
  expect(screen.getByRole("status").textContent).toBe("All 4 household members are checked in.")
  expect(screen.queryByRole("button")).toBeNull()
})

test("the form has no bare input or inline style", () => {
  renderForm(1, 4)
  expect(document.querySelector('[data-slot="number-input-control"]')).toBe(field())
  expect(submitButton().getAttribute("data-slot")).toBe("button")
  expect(document.querySelectorAll("[style]:not([data-slot^='number-input-'])")).toHaveLength(0)
})

test("an agent can set the count and check the household in", async () => {
  checkIn.mockResolvedValue({ outcome: "saved" })
  renderForm(0, 4)
  const components = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of ["People arriving now", "Check in household"]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }

  const result = await agent.act({
    steps: [
      { ref: "People arriving now", action: "setValue", args: [2] },
      { ref: "Check in household", action: "press" },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  await waitFor(() => expect(checkIn).toHaveBeenCalledTimes(1))
  expect(checkIn.mock.calls[0][0].guests).toBe(2)
})
