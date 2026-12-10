import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import VisitorSignupForm from "./VisitorSignupForm"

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

async function fillAndSend(visitType?: string) {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<VisitorSignupForm />)
  await user.type(screen.getByLabelText("First Name"), "Jane")
  await user.type(screen.getByLabelText("Last Name"), "Doe")
  await user.type(screen.getByLabelText("Email"), "jane@example.com")
  await user.type(screen.getByLabelText(/Phone/), "806-555-0100")
  if (visitType) {
    await user.click(screen.getByRole("combobox", { name: /How can we help/ }))
    await user.click(await screen.findByRole("option", { name: visitType }))
  }
  await user.click(screen.getByRole("button", { name: "Count Me In" }))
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
  render(<VisitorSignupForm />)
  expect(screen.getByLabelText("First Name").getAttribute("autocomplete")).toBe("given-name")
  expect(screen.getByLabelText("Last Name").getAttribute("autocomplete")).toBe("family-name")
  expect(screen.getByLabelText("Email").getAttribute("autocomplete")).toBe("email")
  expect(screen.getByLabelText(/Phone/).getAttribute("autocomplete")).toBe("tel")
})

test("it posts the same JSON body and shows a status that stays", async () => {
  reply(200, { success: true })
  await fillAndSend()
  expect(await liveText("status")).toContain("Welcome to Citychurch")
  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe("/api/visitors")
  expect(init.method).toBe("POST")
  expect(JSON.parse(init.body)).toEqual({
    firstName: "Jane",
    lastName: "Doe",
    email: "jane@example.com",
    phone: "806-555-0100",
    visitType: "general",
  })
  expect((screen.getByLabelText("First Name") as HTMLInputElement).value).toBe("")
  await tenSeconds()
  expect(screen.getByRole("status").textContent).not.toBe("")
})

test("the chosen visit type reaches the request body", async () => {
  reply(200, { success: true })
  await fillAndSend("I'd like to volunteer")
  await liveText("status")
  expect(JSON.parse(fetchMock.mock.calls[0][1].body).visitType).toBe("volunteer")
})

test("a server error shows its text in an alert that stays after 10 s", async () => {
  reply(400, { error: "Please enter a valid email address" })
  await fillAndSend()
  expect(await liveText("alert")).toBe("Please enter a valid email address")
  await tenSeconds()
  expect(screen.getByRole("alert").textContent).toBe(
    "Please enter a valid email address"
  )
  expect((screen.getByLabelText("First Name") as HTMLInputElement).value).toBe("Jane")
})

test("a 403 from BotID shows its text", async () => {
  const text =
    "We could not send your form. Call (806) 371-0089 or email info@citykid.me."
  reply(403, { error: text })
  await fillAndSend()
  expect((await liveText("alert"))).toBe(text)
})

test("a response with no error text shows a fallback with the phone and email", async () => {
  reply(500, {})
  await fillAndSend()
  const text = (await liveText("alert"))
  expect(text).toContain("(806) 371-0089")
  expect(text).toContain("info@citykid.me")
})

test("a network failure shows the fallback", async () => {
  fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"))
  await fillAndSend()
  expect((await liveText("alert"))).toContain("(806) 371-0089")
})

test("the next submit clears the old error", async () => {
  reply(500, { error: "Failed to save" })
  const user = await fillAndSend()
  await liveText("alert")
  reply(200, { success: true })
  await user.click(screen.getByRole("button", { name: "Count Me In" }))
  await liveText("status")
  expect(screen.getByRole("alert").textContent).toBe("")
})

test("an empty submit shows a field error and sends nothing", async () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<VisitorSignupForm />)
  await user.click(screen.getByRole("button", { name: "Count Me In" }))
  expect(fetchMock).not.toHaveBeenCalled()
  await waitFor(() => expect(screen.getAllByText("Enter your first name.")).toHaveLength(1))
})

test("an agent can find and fill every field", async () => {
  render(<VisitorSignupForm />)
  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of ["First Name", "Last Name", "Email", "How can we help?", "Count Me In"]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }
  const result = await agent.act({
    steps: [
      { ref: "First Name", action: "setValue", args: ["Jane"] },
      { ref: "Last Name", action: "setValue", args: ["Doe"] },
      { ref: "Email", action: "setValue", args: ["jane@example.com"] },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect((screen.getByLabelText("Last Name") as HTMLInputElement).value).toBe("Doe")
})
