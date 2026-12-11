import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import type { ChristmasBanquet } from "@/lib/christmas"
import ChristmasReservationForm from "./ChristmasReservationForm"

const agent = createAgent()
const fetchMock = vi.fn()

const PARTY_ONE = "00000000-0000-4000-8000-000000000015"
const PARTY_TWO = "00000000-0000-4000-8000-000000000016"
const LOCATION = "Citychurch’s Cafe, 205 S. Polk St"

function banquet(id: string, date: string, order: number, reserved = 0): ChristmasBanquet {
  return {
    id,
    event_id: "event",
    event_date: date,
    doors_open: "18:00:00",
    dinner_at: "18:30:00",
    ends_at: "19:30:00",
    display_order: order,
    seat_capacity: 130,
    seats_reserved: reserved,
    active: true,
  }
}

const twoParties = [
  banquet(PARTY_ONE, "2026-12-15", 1),
  banquet(PARTY_TWO, "2026-12-16", 2),
]

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  fetchMock.mockReset()
})

function reply(status: number, body: unknown) {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }))
}

function renderForm(banquets = twoParties) {
  return render(
    <ChristmasReservationForm banquets={banquets} location={LOCATION} usingPreviewData={false} />
  )
}

function lastBody() {
  return JSON.parse(fetchMock.mock.calls.at(-1)![1].body)
}

function confirmation(status: "confirmed" | "waitlisted", eventDate: string | null) {
  return {
    success: true,
    reservation: {
      confirmationCode: "CC26-ABCD",
      status,
      contactName: "Jane Doe",
      guestCount: 3,
      eventDate,
      doorsOpen: eventDate ? "18:00:00" : null,
      dinnerAt: eventDate ? "18:30:00" : null,
      endsAt: eventDate ? "19:30:00" : null,
      location: LOCATION,
    },
  }
}

async function choose(user: ReturnType<typeof userEvent.setup>, field: RegExp, option: string) {
  await user.click(screen.getByRole("combobox", { name: field }))
  await user.click(await screen.findByRole("option", { name: option }))
}

async function fill(options: { attends?: "Yes" | "No"; guests?: string } = {}) {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  await user.type(screen.getByLabelText("Parent or guardian name"), "Jane Doe")
  await user.type(screen.getByLabelText("Email"), "jane@example.com")
  await user.type(screen.getByLabelText("Mobile phone"), "806-555-0100")
  if (options.guests) await choose(user, /Number of guests/, options.guests)
  await choose(user, /regularly attend a church/, options.attends ?? "No")
  return user
}

async function send(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Reserve your place." }))
}

async function liveText(role: "alert" | "status") {
  await waitFor(() => expect(screen.getByRole(role).textContent).not.toBe(""))
  return screen.getByRole(role).textContent
}

async function tenSeconds() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10000)
  })
}

test("the alert is mounted and empty at first", () => {
  renderForm()
  expect(screen.getByRole("alert").textContent).toBe("")
})

test("it posts the same JSON body to the same endpoint", async () => {
  renderForm()
  reply(200, confirmation("confirmed", "2026-12-15"))
  const user = await fill({ guests: "3 guests" })
  await user.type(screen.getByLabelText(/Dietary needs/), "No nuts")
  await user.type(screen.getByLabelText(/Accessibility needs/), "Ramp")
  await user.type(screen.getByLabelText(/Anything else/), "Thanks")
  await send(user)
  await screen.findByText("CC26-ABCD")
  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe("/api/christmas/reservations")
  expect(init.method).toBe("POST")
  expect(init.headers).toEqual({ "Content-Type": "application/json" })
  expect(JSON.parse(init.body)).toEqual({
    banquetId: PARTY_ONE,
    contactName: "Jane Doe",
    email: "jane@example.com",
    phone: "806-555-0100",
    guestCount: 3,
    attendsChurchRegularly: false,
    churchName: "",
    dietaryNotes: "No nuts",
    accessibilityNotes: "Ramp",
    comments: "Thanks",
    website: "",
    joinWaitlist: false,
  })
})

test("the chosen party radio reaches the request body", async () => {
  renderForm()
  reply(200, confirmation("confirmed", "2026-12-16"))
  const user = await fill()
  const group = screen.getByRole("radiogroup", { name: "Choose your party" })
  const radios = within(group).getAllByRole("radio")
  expect(radios).toHaveLength(2)
  expect(radios[0].getAttribute("aria-checked")).toBe("true")
  await user.click(radios[1])
  expect(radios[1].getAttribute("aria-checked")).toBe("true")
  await send(user)
  await screen.findByText("CC26-ABCD")
  expect(lastBody().banquetId).toBe(PARTY_TWO)
})

test("a full party is disabled and the first open party is chosen", () => {
  renderForm([banquet(PARTY_ONE, "2026-12-15", 1, 130), banquet(PARTY_TWO, "2026-12-16", 2)])
  const radios = within(screen.getByRole("radiogroup")).getAllByRole("radio")
  expect(radios[0].hasAttribute("data-disabled")).toBe(true)
  expect(radios[1].hasAttribute("data-disabled")).toBe(false)
  expect(radios[1].getAttribute("aria-checked")).toBe("true")
  expect(screen.getByText("Full")).toBeTruthy()
})

const oneFull = () => [banquet(PARTY_ONE, "2026-12-15", 1, 130), banquet(PARTY_TWO, "2026-12-16", 2)]
const waitlistRadio = () => screen.getByRole("radio", { name: /Join the waitlist/ })

test("no waitlist choice shows while every party has seats", () => {
  renderForm()
  expect(screen.queryByRole("radio", { name: /Join the waitlist/ })).toBeNull()
})

test("a full party adds a waitlist choice that says first come, first served", () => {
  renderForm(oneFull())
  expect(waitlistRadio().getAttribute("aria-checked")).toBe("false")
  const card = waitlistRadio().closest("label")!
  expect(card.textContent).toContain("We will add your family to the waitlist.")
  expect(card.textContent).toContain("cancellations or no-shows")
  expect(card.textContent).toContain("first come, first served")
})

test("the waitlist choice sends a waitlist request and shows the waitlist confirmation", async () => {
  renderForm(oneFull())
  reply(200, { ...confirmation("waitlisted", null), outcome: "waitlisted" })
  const user = await fill()
  await user.click(waitlistRadio())
  await user.click(screen.getByRole("button", { name: "Join the waitlist." }))
  const status = await screen.findByRole("status")
  expect(lastBody().joinWaitlist).toBe(true)
  expect(lastBody().banquetId).toBe("")
  expect(status.textContent).toContain("You are on the waitlist, Jane Doe.")
  expect(status.textContent).toContain("first come, first served")
})

test("when every party is full, the waitlist is chosen", () => {
  renderForm([banquet(PARTY_ONE, "2026-12-15", 1, 130), banquet(PARTY_TWO, "2026-12-16", 2, 130)])
  expect(waitlistRadio().getAttribute("aria-checked")).toBe("true")
  expect(screen.getByRole("button", { name: "Join the waitlist." })).toBeTruthy()
})

test("an empty church answer sends nothing and names the question", async () => {
  renderForm()
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  await user.type(screen.getByLabelText("Parent or guardian name"), "Jane Doe")
  await user.type(screen.getByLabelText("Email"), "jane@example.com")
  await user.type(screen.getByLabelText("Mobile phone"), "806-555-0100")
  await send(user)
  expect(await screen.findByText("Choose yes or no.")).toBeTruthy()
  expect(fetchMock).not.toHaveBeenCalled()
  // A browser with no form validation submits anyway. The guard stops it.
  fireEvent.submit(screen.getByRole("button", { name: "Reserve your place." }).closest("form")!)
  expect(await liveText("alert")).toContain("Do you regularly attend a church?")
  expect(fetchMock).not.toHaveBeenCalled()
})

test("seat text uses a seat state, not a fixed color", () => {
  const { container } = renderForm([
    banquet(PARTY_ONE, "2026-12-15", 1, 120),
    banquet(PARTY_TWO, "2026-12-16", 2),
  ])
  const seats = [...container.querySelectorAll<HTMLElement>(".christmas-party-card-seats")]
  expect(seats.map((el) => el.dataset.seats)).toEqual(["low", "open"])
  expect(seats.every((el) => el.style.color === "")).toBe(true)
})

test("a yes answer shows the church name field and sends it", async () => {
  renderForm()
  expect(screen.queryByLabelText(/Church name/)).toBeNull()
  reply(200, confirmation("confirmed", "2026-12-15"))
  const user = await fill({ attends: "Yes" })
  await user.type(screen.getByLabelText(/Church name/), "Grace Church")
  await send(user)
  await screen.findByText("CC26-ABCD")
  expect(lastBody()).toMatchObject({ attendsChurchRegularly: true, churchName: "Grace Church" })
})

test("the website honeypot is a plain hidden input with no label", () => {
  const { container } = renderForm()
  const trap = container.querySelector<HTMLInputElement>('input[name="website"]')
  expect(trap).not.toBeNull()
  expect(trap!.labels?.length ?? 0).toBe(0)
  expect(trap!.getAttribute("aria-label")).toBeNull()
  expect(trap!.tabIndex).toBe(-1)
  expect(trap!.getAttribute("autocomplete")).toBe("off")
  expect(trap!.closest('[aria-hidden="true"]')).not.toBeNull()
  expect(trap!.hasAttribute("data-slot")).toBe(false)
  expect(screen.queryByText("Website")).toBeNull()
})

test("a server error shows its text in an alert that stays after 10 s", async () => {
  renderForm()
  reply(409, { error: "Registration is currently closed." })
  const user = await fill()
  await send(user)
  expect(await liveText("alert")).toBe("Registration is currently closed.")
  await tenSeconds()
  expect(screen.getByRole("alert").textContent).toBe("Registration is currently closed.")
  expect((screen.getByLabelText("Parent or guardian name") as HTMLInputElement).value).toBe(
    "Jane Doe"
  )
})

test("a 403 from BotID shows its text", async () => {
  const text = "We could not send your form. Call (806) 371-0089 or email info@citykid.me."
  renderForm()
  reply(403, { error: text })
  const user = await fill()
  await send(user)
  expect(await liveText("alert")).toBe(text)
})

test("a response with no error text shows a fallback with the phone and email", async () => {
  renderForm()
  reply(500, {})
  const user = await fill()
  await send(user)
  const text = await liveText("alert")
  expect(text).toContain("(806) 371-0089")
  expect(text).toContain("info@citykid.me")
})

test("a network failure shows the fallback", async () => {
  renderForm()
  fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"))
  const user = await fill()
  await send(user)
  expect(await liveText("alert")).toContain("(806) 371-0089")
})

test("the next submit clears the old error", async () => {
  renderForm()
  reply(500, { error: "Failed to save" })
  const user = await fill()
  await send(user)
  await liveText("alert")
  fetchMock.mockReturnValueOnce(new Promise(() => {}))
  await send(user)
  await waitFor(() => expect(screen.getByRole("alert").textContent).toBe(""))
})

test("a confirmed reservation shows the ticket details", async () => {
  renderForm()
  reply(200, confirmation("confirmed", "2026-12-15"))
  const user = await fill()
  await send(user)
  const status = await screen.findByRole("status")
  expect(status.textContent).toContain("Your reservation is awaiting approval.")
  expect(status.textContent).toContain("CC26-ABCD")
  expect(status.textContent).toContain(LOCATION)
  expect(status.textContent).not.toContain("already")
})

test("a repeat sign-up says the request is already on file", async () => {
  renderForm()
  reply(200, { ...confirmation("confirmed", "2026-12-15"), outcome: "existing" })
  const user = await fill()
  await send(user)
  const status = await screen.findByRole("status")
  expect(status.textContent).toContain("You already have a reservation, Jane Doe.")
  expect(status.textContent).toContain("we did not make a new one")
  expect(status.textContent).toContain("(806) 371-0089")
  expect(status.textContent).toContain("CC26-ABCD")
  expect(status.textContent).not.toContain("Your reservation is awaiting approval.")
})

test("a repeat waitlist sign-up says the person is already on the waitlist", async () => {
  renderForm()
  reply(200, { ...confirmation("waitlisted", null), outcome: "existing" })
  const user = await fill()
  await send(user)
  const status = await screen.findByRole("status")
  expect(status.textContent).toContain("You are already on the waitlist, Jane Doe.")
  expect(status.textContent).not.toContain("Both parties are full right now.")
})

test("a full party offers the other party, then the waitlist", async () => {
  renderForm()
  reply(409, {
    code: "BANQUET_FULL",
    error: "That party does not have enough open seats. Your information is still here.",
    fullBanquetId: PARTY_ONE,
    alternativeBanquetId: PARTY_TWO,
    banquets: [{ id: PARTY_ONE, seats_reserved: 130 }],
  })
  const user = await fill()
  await send(user)
  const heading = await screen.findByRole("heading", { name: /party is full/ })
  await waitFor(() => expect(document.activeElement).toBe(heading))
  expect(screen.getByRole("alert").textContent).toBe("")

  reply(500, { error: "We could not save your reservation. Please try again." })
  await user.click(screen.getByRole("button", { name: /Register for/ }))
  expect(await liveText("alert")).toBe("We could not save your reservation. Please try again.")
  expect(lastBody()).toMatchObject({ banquetId: PARTY_TWO, joinWaitlist: false })

  reply(200, confirmation("waitlisted", null))
  await user.click(screen.getByRole("button", { name: "Add me to the waitlist" }))
  const status = await screen.findByRole("status")
  expect(status.textContent).toContain("You are on the waitlist, Jane Doe.")
  expect(lastBody()).toMatchObject({ banquetId: PARTY_ONE, joinWaitlist: true })
})

test("go back returns to the form with the answers kept", async () => {
  renderForm()
  reply(409, { code: "BANQUET_FULL", fullBanquetId: PARTY_ONE, alternativeBanquetId: null })
  const user = await fill()
  await send(user)
  await screen.findByRole("heading", { name: /party is full/ })
  expect(screen.queryByRole("button", { name: /Register for/ })).toBeNull()
  await user.click(screen.getByRole("button", { name: "Go back" }))
  expect((screen.getByLabelText("Parent or guardian name") as HTMLInputElement).value).toBe(
    "Jane Doe"
  )
})

test("an agent can find and fill every field", async () => {
  renderForm()
  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of [
    "Choose your party",
    "Parent or guardian name",
    "Number of guests",
    "Email",
    "Mobile phone",
    "Do you regularly attend a church?",
    "Reserve your place.",
  ]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }
  const result = await agent.act({
    steps: [
      { ref: "Choose your party", action: "setValue", args: [PARTY_TWO] },
      { ref: "Parent or guardian name", action: "setValue", args: ["Jane Doe"] },
      { ref: "Email", action: "setValue", args: ["jane@example.com"] },
      { ref: "Mobile phone", action: "setValue", args: ["806-555-0100"] },
      { ref: "Number of guests", action: "setValue", args: ["4 guests"] },
      { ref: "Do you regularly attend a church?", action: "setValue", args: ["Yes"] },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect((screen.getByLabelText("Parent or guardian name") as HTMLInputElement).value).toBe(
    "Jane Doe"
  )
  expect(screen.getByLabelText(/Church name/)).toBeTruthy()
  const radios = within(screen.getByRole("radiogroup")).getAllByRole("radio")
  expect(radios[1].getAttribute("aria-checked")).toBe("true")
})
