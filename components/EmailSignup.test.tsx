import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import EmailSignup from "./EmailSignup"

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

async function liveText(role: "alert" | "status") {
  await waitFor(() => expect(screen.getByRole(role).textContent).not.toBe(""))
  return screen.getByRole(role).textContent
}

async function tenSeconds() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10000)
  })
}

async function send(props: React.ComponentProps<typeof EmailSignup> = {}) {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<EmailSignup {...props} />)
  if (props.variant !== "footer") {
    await user.type(
      screen.getByRole("textbox", { name: "First name" }),
      "Jane"
    )
  }
  await user.type(
    screen.getByRole("textbox", { name: "Email" }),
    "jane@example.com"
  )
  await user.click(screen.getByRole("button"))
  return user
}

test("stacked: each input has a name and an autocomplete value", () => {
  render(<EmailSignup />)
  const email = screen.getByRole("textbox", { name: "Email" })
  const first = screen.getByRole("textbox", { name: "First name" })
  expect(email.getAttribute("autocomplete")).toBe("email")
  expect(first.getAttribute("autocomplete")).toBe("given-name")
  expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(
    "Stay Connected"
  )
})

test("footer: the email input has a name and the h2 stays", () => {
  render(<EmailSignup variant="footer" />)
  const email = screen.getByRole("textbox", { name: "Email" })
  expect(email.getAttribute("autocomplete")).toBe("email")
  expect(screen.queryByRole("textbox", { name: "First name" })).toBeNull()
  const h2 = screen.getByRole("heading", { level: 2 })
  expect(h2.textContent).toBe("Join Our Email List")
  expect(h2.className).toBe("footer-heading")
})

test("stacked: it posts the same body and the success message stays", async () => {
  reply(200, { success: true })
  await send({ tag: "summer-mission-2026-impact-report" })
  const text = await liveText("status")
  expect(text).toContain("Almost done.")
  expect(text).toContain("Check your email to confirm your signup.")
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe("/api/subscribe")
  expect(init.method).toBe("POST")
  expect(JSON.parse(init.body)).toEqual({
    email: "jane@example.com",
    firstName: "Jane",
    tag: "summer-mission-2026-impact-report",
  })
  await tenSeconds()
  expect(screen.getByRole("status").textContent).toContain("Almost done.")
})

test("footer: it posts the default tag and the success message stays", async () => {
  reply(200, { success: true })
  await send({ variant: "footer" })
  expect(await liveText("status")).toContain(
    "Check your email to confirm your signup."
  )
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
    email: "jane@example.com",
    firstName: "",
    tag: "website-signup-2026",
  })
  await tenSeconds()
  expect(screen.getByRole("status").textContent).not.toBe("")
})

test("a server error shows its text and stays after 10 s", async () => {
  reply(400, { error: "Valid email required" })
  await send()
  expect(await liveText("alert")).toBe("Valid email required")
  await tenSeconds()
  expect(screen.getByRole("alert").textContent).toBe("Valid email required")
})

test("a 403 from BotID shows its text", async () => {
  const text =
    "We could not send your form. Call (806) 371-0089 or email info@citykid.me."
  reply(403, { error: text })
  await send({ variant: "footer" })
  expect(await liveText("alert")).toBe(text)
})

test("a response with no error text shows a fallback with the phone and email", async () => {
  reply(500, {})
  await send()
  const text = await liveText("alert")
  expect(text).toContain("(806) 371-0089")
  expect(text).toContain("info@citykid.me")
})

test("a network failure shows the fallback", async () => {
  fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"))
  await send()
  expect(await liveText("alert")).toContain("(806) 371-0089")
})

test("the next submit clears the old error", async () => {
  reply(500, { error: "Failed to save" })
  const user = await send()
  await liveText("alert")
  reply(200, { success: true })
  await user.click(screen.getByRole("button"))
  await liveText("status")
  expect(screen.getByRole("alert").textContent).toBe("")
})

test("an agent can find and fill every field", async () => {
  render(<EmailSignup />)
  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of ["First name", "Email", "Join the List"]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }
  const result = await agent.act({
    steps: [
      { ref: "First name", action: "setValue", args: ["Jane"] },
      { ref: "Email", action: "setValue", args: ["jane@example.com"] },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect((screen.getByRole("textbox", { name: "Email" }) as HTMLInputElement).value).toBe(
    "jane@example.com"
  )
})
