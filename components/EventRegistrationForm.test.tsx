import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import EventRegistrationForm from "./EventRegistrationForm"

const agent = createAgent()
const fetchMock = vi.fn()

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
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(body), { status })
  )
}

function renderForm() {
  return render(
    <EventRegistrationForm eventSlug="easter-2026" eventTitle="Easter Service" />
  )
}

async function fillAndSend(people?: string) {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  renderForm()
  await user.type(screen.getByLabelText("Name"), "Jane Doe")
  await user.type(screen.getByLabelText("Email"), "jane@example.com")
  await user.type(screen.getByLabelText(/Phone/), "806-555-0100")
  await user.type(screen.getByLabelText(/Comments/), "Two kids")
  if (people) {
    await user.click(screen.getByRole("combobox", { name: /Number of People/ }))
    await user.click(await screen.findByRole("option", { name: people }))
  }
  await user.click(screen.getByRole("button", { name: "Register" }))
  return user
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

test("the fields have autocomplete values", () => {
  renderForm()
  expect(screen.getByLabelText("Name").getAttribute("autocomplete")).toBe("name")
  expect(screen.getByLabelText("Email").getAttribute("autocomplete")).toBe("email")
  expect(screen.getByLabelText(/Phone/).getAttribute("autocomplete")).toBe("tel")
})

test("the live regions are mounted and empty at first", () => {
  renderForm()
  expect(screen.getByRole("alert").textContent).toBe("")
  expect(screen.getByRole("status").textContent).toBe("")
})

test("it posts the same JSON body, with a number for numPeople, and the status stays", async () => {
  reply(200, { success: true })
  await fillAndSend()
  expect(await liveText("status")).toContain("registered")
  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe("/api/register")
  expect(init.method).toBe("POST")
  expect(JSON.parse(init.body)).toEqual({
    eventSlug: "easter-2026",
    eventTitle: "Easter Service",
    name: "Jane Doe",
    email: "jane@example.com",
    phone: "806-555-0100",
    numPeople: 1,
    comments: "Two kids",
  })
  expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("")
  await tenSeconds()
  expect(screen.getByRole("status").textContent).not.toBe("")
})

test("the chosen people count reaches the request body as a number", async () => {
  reply(200, { success: true })
  await fillAndSend("3 people")
  await liveText("status")
  expect(JSON.parse(fetchMock.mock.calls[0][1].body).numPeople).toBe(3)
})

test("a server error shows its text in an alert that stays after 10 s", async () => {
  reply(400, { error: "Please enter a valid email address" })
  await fillAndSend()
  expect(await liveText("alert")).toBe("Please enter a valid email address")
  await tenSeconds()
  expect(screen.getByRole("alert").textContent).toBe(
    "Please enter a valid email address"
  )
  expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Jane Doe")
})

test("a 403 from BotID shows its text", async () => {
  const text =
    "We could not send your form. Call (806) 371-0089 or email info@citykid.me."
  reply(403, { error: text })
  await fillAndSend()
  expect(await liveText("alert")).toBe(text)
})

test("a response with no error text shows a fallback with the phone and email", async () => {
  reply(500, {})
  await fillAndSend()
  const text = await liveText("alert")
  expect(text).toContain("(806) 371-0089")
  expect(text).toContain("info@citykid.me")
})

test("a network failure shows the fallback", async () => {
  fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"))
  await fillAndSend()
  expect(await liveText("alert")).toContain("(806) 371-0089")
})

test("the next submit clears the old error", async () => {
  reply(500, { error: "Failed to save" })
  const user = await fillAndSend()
  await liveText("alert")
  reply(200, { success: true })
  await user.click(screen.getByRole("button", { name: "Register" }))
  await liveText("status")
  expect(screen.getByRole("alert").textContent).toBe("")
})

test("an empty submit shows a field error and sends nothing", async () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  renderForm()
  await user.click(screen.getByRole("button", { name: "Register" }))
  expect(fetchMock).not.toHaveBeenCalled()
  await waitFor(() => expect(screen.getAllByText("Enter your name.")).toHaveLength(1))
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
  for (const label of ["Name", "Email", "Number of People", "Register"]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }
  const result = await agent.act({
    steps: [
      { ref: "Name", action: "setValue", args: ["Jane Doe"] },
      { ref: "Email", action: "setValue", args: ["jane@example.com"] },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Jane Doe")
})
