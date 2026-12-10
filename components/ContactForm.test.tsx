import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import ContactForm from "./ContactForm"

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

async function fillAndSend() {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<ContactForm />)
  await user.type(screen.getByLabelText("Name"), "Jane Doe")
  await user.type(screen.getByLabelText("Email"), "jane@example.com")
  await user.type(screen.getByLabelText("Message"), "Hello there")
  await user.click(screen.getByRole("button", { name: "Send Message" }))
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
  render(<ContactForm />)
  expect(screen.getByLabelText("Name").getAttribute("autocomplete")).toBe("name")
  expect(screen.getByLabelText("Email").getAttribute("autocomplete")).toBe("email")
})

test("it posts the same JSON body and shows a status that stays", async () => {
  reply(200, { success: true })
  await fillAndSend()
  expect(await liveText("status")).toContain("received your message")
  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe("/api/contact")
  expect(init.method).toBe("POST")
  expect(JSON.parse(init.body)).toEqual({
    name: "Jane Doe",
    email: "jane@example.com",
    message: "Hello there",
  })
  expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("")
  await tenSeconds()
  expect(screen.getByRole("status").textContent).not.toBe("")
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
  await user.click(screen.getByRole("button", { name: "Send Message" }))
  await liveText("status")
  expect(screen.getByRole("alert").textContent).toBe("")
})

test("an empty submit shows a field error and sends nothing", async () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<ContactForm />)
  await user.click(screen.getByRole("button", { name: "Send Message" }))
  expect(fetchMock).not.toHaveBeenCalled()
  await waitFor(() => expect(screen.getAllByText("Enter your name.")).toHaveLength(1))
})

test("an agent can find and fill every field", async () => {
  render(<ContactForm />)
  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of ["Name", "Email", "Message", "Send Message"]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }
  const result = await agent.act({
    steps: [
      { ref: "Name", action: "setValue", args: ["Jane Doe"] },
      { ref: "Email", action: "setValue", args: ["jane@example.com"] },
      { ref: "Message", action: "setValue", args: ["Hello"] },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("Hello")
})
