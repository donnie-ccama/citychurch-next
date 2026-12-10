import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, expect, test, vi } from "vitest"
import DtkRequestForm from "./DtkRequestForm"

const agent = createAgent()
const fetchMock = vi.fn()

afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockReset()
})

function reply(status: number, body: unknown) {
  vi.stubGlobal("fetch", fetchMock)
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }))
}

async function fillAndSend(lang: "en" | "es" = "en") {
  const user = userEvent.setup()
  render(<DtkRequestForm lang={lang} defaultEmail="" />)
  await user.type(screen.getByLabelText(lang === "en" ? "Name" : "Nombre"), "Jane Doe")
  await user.type(
    screen.getByLabelText(lang === "en" ? "Email" : "Correo electrónico"),
    "jane@example.com"
  )
  await user.type(
    screen.getByLabelText(lang === "en" ? "Note (optional)" : "Nota (opcional)"),
    "Hello"
  )
  await user.click(
    screen.getByRole("button", { name: lang === "en" ? "Request access" : "Solicitar acceso" })
  )
  return user
}

async function liveText(role: "alert" | "status") {
  await waitFor(() => expect(screen.getByRole(role).textContent).not.toBe(""))
  return screen.getByRole(role).textContent
}

test("the fields have autocomplete values and the email default", () => {
  render(<DtkRequestForm lang="en" defaultEmail="me@example.com" />)
  expect(screen.getByLabelText("Name").getAttribute("autocomplete")).toBe("name")
  const email = screen.getByLabelText("Email") as HTMLInputElement
  expect(email.getAttribute("autocomplete")).toBe("email")
  expect(email.value).toBe("me@example.com")
})

test("it posts the same JSON body and shows the received status", async () => {
  reply(200, { success: true })
  await fillAndSend()
  expect(await liveText("status")).toContain("Request received")
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe("/api/discipleship/request")
  expect(init.method).toBe("POST")
  expect(JSON.parse(init.body)).toEqual({
    lang: "en",
    name: "Jane Doe",
    email: "jane@example.com",
    note: "Hello",
    website: "",
  })
})

test("a 400 shows the server text in an alert", async () => {
  reply(400, { error: "Please enter a valid email address." })
  await fillAndSend()
  expect(await liveText("alert")).toBe("Please enter a valid email address.")
})

test("a 403 from BotID shows its text", async () => {
  const text =
    "We could not send your form. Call (806) 371-0089 or email info@citykid.me."
  reply(403, { error: text })
  await fillAndSend()
  expect(await liveText("alert")).toBe(text)
})

test("a response with no error text shows the generic text", async () => {
  reply(500, {})
  await fillAndSend()
  expect(await liveText("alert")).toBe("Something went wrong. Please try again.")
})

test("a network failure shows the Spanish generic text", async () => {
  vi.stubGlobal("fetch", fetchMock)
  fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"))
  await fillAndSend("es")
  expect(await liveText("alert")).toBe("Algo salió mal. Inténtelo de nuevo.")
})

test("the next submit clears the old error", async () => {
  reply(500, { error: "Failed to save" })
  const user = await fillAndSend()
  await liveText("alert")
  reply(200, { success: true })
  await user.click(screen.getByRole("button", { name: "Request access" }))
  await liveText("status")
  expect(screen.queryByRole("alert")).toBeNull()
})

test("an empty submit shows a field error and sends nothing", async () => {
  vi.stubGlobal("fetch", fetchMock)
  const user = userEvent.setup()
  render(<DtkRequestForm lang="en" defaultEmail="" />)
  await user.click(screen.getByRole("button", { name: "Request access" }))
  expect(fetchMock).not.toHaveBeenCalled()
  await waitFor(() =>
    expect(screen.getAllByText("Please enter your name.")).toHaveLength(1)
  )
})

test("an agent can find and fill every field", async () => {
  render(<DtkRequestForm lang="en" defaultEmail="" />)
  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of ["Name", "Email", "Note (optional)", "Request access"]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }
  const result = await agent.act({
    steps: [
      { ref: "Name", action: "setValue", args: ["Jane Doe"] },
      { ref: "Email", action: "setValue", args: ["jane@example.com"] },
      { ref: "Note (optional)", action: "setValue", args: ["Hello"] },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
})
