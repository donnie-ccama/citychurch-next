import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import SocialShare from "./SocialShare"

const agent = createAgent()
const fetchMock = vi.fn()
const writeText = vi.fn()

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock)
  writeText.mockResolvedValue(undefined)
})

afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockReset()
  writeText.mockReset()
})

// userEvent.setup() installs its own clipboard, so replace it after setup.
function stubClipboard() {
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  })
}

// The toast region has its own status role, so find the form messages by class.
function live(role: "alert" | "status") {
  const el = document.querySelector(
    role === "alert" ? ".social-share-error" : ".social-share-thanks"
  )
  if (!el) throw new Error(`no ${role} element`)
  expect(el.getAttribute("role")).toBe(role)
  return el
}

function reply(status: number, body: unknown) {
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(body), { status })
  )
}

async function openPrompt() {
  const user = userEvent.setup()
  stubClipboard()
  render(<SocialShare title="A post" slug="a-post" />)
  await user.click(screen.getByRole("button", { name: "Copy link" }))
  return user
}

async function liveText(role: "alert" | "status") {
  await waitFor(() => expect(live(role).textContent).not.toBe(""))
  return live(role).textContent
}

test("copy writes the page URL and shows a Link copied toast", async () => {
  await openPrompt()
  expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/blog/a-post`)
  expect(await screen.findByText("Link copied")).toBeTruthy()
})

test("a clipboard failure tells the user to copy by hand", async () => {
  writeText.mockRejectedValueOnce(new Error("denied"))
  await openPrompt()
  expect(await screen.findByText("We could not copy the link")).toBeTruthy()
  expect(screen.getByText(/Copy it by hand/)).toBeTruthy()
  expect(screen.queryByText("Link copied")).toBeNull()
})

test("a handle is posted with the same JSON body", async () => {
  reply(200, { success: true })
  const user = await openPrompt()
  await user.type(screen.getByLabelText(/handle/), "@jane")
  await user.click(screen.getByRole("button", { name: "Submit handle" }))
  expect(await liveText("status")).toBe("Thank you for sharing!")
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe("/api/blog-share")
  expect(init.method).toBe("POST")
  expect(JSON.parse(init.body)).toEqual({
    title: "A post",
    slug: "a-post",
    platform: "Copy Link",
    handle: "@jane",
  })
})

test("a server error shows its text in an alert and keeps the prompt", async () => {
  reply(500, { error: "Failed to save" })
  const user = await openPrompt()
  await user.type(screen.getByLabelText(/handle/), "@jane")
  await user.click(screen.getByRole("button", { name: "Submit handle" }))
  expect(await liveText("alert")).toBe("Failed to save")
  expect(screen.getByLabelText(/handle/)).toBeTruthy()
})

test("a 403 from BotID shows its text", async () => {
  const text =
    "We could not send your form. Call (806) 371-0089 or email info@citykid.me."
  reply(403, { error: text })
  const user = await openPrompt()
  await user.click(screen.getByRole("button", { name: "Skip" }))
  expect(await liveText("alert")).toBe(text)
})

test("a response with no error text shows a fallback with the phone and email", async () => {
  reply(500, {})
  const user = await openPrompt()
  await user.click(screen.getByRole("button", { name: "Skip" }))
  const text = await liveText("alert")
  expect(text).toContain("(806) 371-0089")
  expect(text).toContain("info@citykid.me")
})

test("a network failure shows the fallback", async () => {
  fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"))
  const user = await openPrompt()
  await user.click(screen.getByRole("button", { name: "Skip" }))
  expect(await liveText("alert")).toContain("(806) 371-0089")
})

test("the next share clears the old error", async () => {
  reply(500, { error: "Failed to save" })
  const user = await openPrompt()
  await user.click(screen.getByRole("button", { name: "Skip" }))
  await liveText("alert")
  await user.click(screen.getByRole("button", { name: "Copy link" }))
  expect(live("alert").textContent).toBe("")
})

test("an agent can find and fill every control", async () => {
  const user = userEvent.setup()
  render(<SocialShare title="A post" slug="a-post" />)
  await user.click(screen.getByRole("button", { name: "Copy link" }))
  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of ["Share on Facebook", "Share on LinkedIn", "Copy link", "Skip"]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }
  const result = await agent.act({
    steps: [{ ref: "Your social media handle", action: "setValue", args: ["@jane"] }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect((screen.getByLabelText(/handle/) as HTMLInputElement).value).toBe("@jane")
})
