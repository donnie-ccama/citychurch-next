import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import ProofOfLifeSubmitForm from "./ProofOfLifeSubmitForm"

const uploadMock = vi.fn()
const getPublicUrlMock = vi.fn()
const fromMock = vi.fn()

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ storage: { from: fromMock } }),
}))

const agent = createAgent()
const fetchMock = vi.fn()
const PHONE_TEXT =
  "We could not send your form. Call (806) 371-0089 or email info@citykid.me."

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co")
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key")
  vi.stubGlobal("fetch", fetchMock)
  vi.stubGlobal("URL", Object.assign(URL, {
    createObjectURL: vi.fn(() => "blob:preview"),
    revokeObjectURL: vi.fn(),
  }))
  uploadMock.mockResolvedValue({ error: null })
  getPublicUrlMock.mockImplementation((name: string) => ({
    data: {
      publicUrl: `https://example.supabase.co/storage/v1/object/public/proof-of-life-photos/${name}`,
    },
  }))
  fromMock.mockReturnValue({ upload: uploadMock, getPublicUrl: getPublicUrlMock })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  fetchMock.mockReset()
  uploadMock.mockReset()
  getPublicUrlMock.mockReset()
  fromMock.mockReset()
})

function reply(status: number, body: unknown) {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }))
}

function setup() {
  const user = userEvent.setup({ pointerEventsCheck: 0, applyAccept: false })
  render(<ProofOfLifeSubmitForm />)
  return user
}

function chooser() {
  return document.querySelector('input[type="file"]') as HTMLInputElement
}

async function choose(user: ReturnType<typeof userEvent.setup>, file: File) {
  await user.upload(chooser(), file)
}

function photo(name: string, type: string, size = 100) {
  return new File([new Uint8Array(size)], name, { type })
}

// The file input has its own polite live region with role="status".
// The form's messages are the <p> elements.
function message(role: "alert" | "status") {
  return screen.getAllByRole(role).find((el) => el.tagName === "P")!
}

async function liveText(role: "alert" | "status") {
  await waitFor(() => expect(message(role).textContent).not.toBe(""))
  return message(role).textContent
}

test.each([
  ["a.jpg", "image/jpeg"],
  ["a.png", "image/png"],
  ["a.webp", "image/webp"],
  ["a.gif", "image/gif"],
  ["a.heic", "image/heic"],
  ["a.heic", ""],
])("it accepts %s with type '%s'", async (name, type) => {
  const user = setup()
  await choose(user, photo(name, type))
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Submit Photo" })).toHaveProperty(
      "disabled",
      false
    )
  )
  expect(message("alert").textContent).toBe("")
})

test.each([
  ["notes.txt", "text/plain"],
  ["doc.pdf", "application/pdf"],
])("it rejects %s with a message and uploads nothing", async (name, type) => {
  const user = setup()
  await choose(user, photo(name, type))
  const text = await liveText("alert")
  expect(text).toContain("JPG, PNG, WebP, GIF or HEIC")
  expect(screen.getByRole("button", { name: "Submit Photo" })).toHaveProperty(
    "disabled",
    true
  )
  expect(uploadMock).not.toHaveBeenCalled()
  expect(fetchMock).not.toHaveBeenCalled()
})

test("it rejects a file over 20 MB", async () => {
  const user = setup()
  await choose(user, photo("big.jpg", "image/jpeg", 20 * 1024 * 1024 + 1))
  expect(await liveText("alert")).toContain("20 MB")
  expect(uploadMock).not.toHaveBeenCalled()
})

test("an uppercase .JPG uploads with a lowercase extension and the same body shape", async () => {
  reply(200, { success: true })
  const user = setup()
  const file = photo("IMG_0001.JPG", "image/jpeg")
  await choose(user, file)
  await user.type(screen.getByLabelText("Description"), "  Sunday  ")
  await user.click(screen.getByRole("button", { name: "Submit Photo" }))
  expect(await liveText("status")).toContain("Photo submitted")
  expect(fromMock).toHaveBeenCalledWith("proof-of-life-photos")
  const [path, sent, options] = uploadMock.mock.calls[0]
  expect(path).toMatch(/^[0-9a-f-]{36}\.jpg$/)
  expect(sent).toBe(file)
  expect(options.upsert).not.toBe(true)
  expect(options).toEqual({ contentType: "image/jpeg", cacheControl: "3600" })
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe("/api/proof-of-life")
  expect(init.method).toBe("POST")
  expect(JSON.parse(init.body)).toEqual({
    photo_url: `https://example.supabase.co/storage/v1/object/public/proof-of-life-photos/${path}`,
    description: "Sunday",
  })
})

test("an extension with no match falls back to jpg", async () => {
  reply(200, { success: true })
  const user = setup()
  await choose(user, photo("holiday", "image/png"))
  await user.click(screen.getByRole("button", { name: "Submit Photo" }))
  await liveText("status")
  expect(uploadMock.mock.calls[0][0]).toMatch(/\.jpg$/)
})

test("remove clears the file and disables submit", async () => {
  const user = setup()
  await choose(user, photo("a.jpg", "image/jpeg"))
  const remove = await screen.findByRole("button", { name: /remove/i })
  await user.click(remove)
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Submit Photo" })).toHaveProperty(
      "disabled",
      true
    )
  )
  expect(screen.queryByRole("button", { name: /remove/i })).toBeNull()
})

test("a server error shows its text in an alert", async () => {
  reply(500, { error: "Failed to save submission" })
  const user = setup()
  await choose(user, photo("a.jpg", "image/jpeg"))
  await user.click(screen.getByRole("button", { name: "Submit Photo" }))
  expect(await liveText("alert")).toBe("Failed to save submission")
})

test("a 403 from BotID shows its text", async () => {
  reply(403, { error: PHONE_TEXT })
  const user = setup()
  await choose(user, photo("a.jpg", "image/jpeg"))
  await user.click(screen.getByRole("button", { name: "Submit Photo" }))
  expect(await liveText("alert")).toBe(PHONE_TEXT)
})

test("a response with no error text shows a fallback with the phone and email", async () => {
  reply(500, {})
  const user = setup()
  await choose(user, photo("a.jpg", "image/jpeg"))
  await user.click(screen.getByRole("button", { name: "Submit Photo" }))
  const text = await liveText("alert")
  expect(text).toContain("(806) 371-0089")
  expect(text).toContain("info@citykid.me")
})

test("a failed upload shows the fallback and does not call the API", async () => {
  uploadMock.mockResolvedValueOnce({ error: { message: "denied" } })
  const user = setup()
  await choose(user, photo("a.jpg", "image/jpeg"))
  await user.click(screen.getByRole("button", { name: "Submit Photo" }))
  expect(await liveText("alert")).toContain("(806) 371-0089")
  expect(fetchMock).not.toHaveBeenCalled()
})

test("the next submit clears the old error", async () => {
  reply(500, { error: "Failed to save submission" })
  const user = setup()
  await choose(user, photo("a.jpg", "image/jpeg"))
  await user.click(screen.getByRole("button", { name: "Submit Photo" }))
  await liveText("alert")
  reply(200, { success: true })
  await user.click(screen.getByRole("button", { name: "Submit Photo" }))
  await liveText("status")
  expect(message("alert").textContent).toBe("")
})

test("an agent can find and fill every field", async () => {
  render(<ProofOfLifeSubmitForm />)
  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of ["Description", "Submit Photo"]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }
  const result = await agent.act({
    steps: [{ ref: "Description", action: "setValue", args: ["Hello"] }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect((screen.getByLabelText("Description") as HTMLTextAreaElement).value).toBe("Hello")
})

test("a .HEIC file with an empty type uploads with the image/heic content type", async () => {
  reply(200, { success: true })
  const user = setup()
  await choose(user, photo("IMG_0002.HEIC", ""))
  await user.click(screen.getByRole("button", { name: "Submit Photo" }))
  await liveText("status")
  const [path, , options] = uploadMock.mock.calls[0]
  expect(path).toMatch(/\.heic$/)
  expect(options.contentType).toBe("image/heic")
})

test("a .txt file with an empty type is rejected and uploads nothing", async () => {
  const user = setup()
  await choose(user, photo("notes.txt", ""))
  expect(await liveText("alert")).toContain("JPG, PNG, WebP, GIF or HEIC")
  expect(screen.getByRole("button", { name: "Submit Photo" })).toHaveProperty("disabled", true)
  expect(uploadMock).not.toHaveBeenCalled()
  expect(fetchMock).not.toHaveBeenCalled()
})
