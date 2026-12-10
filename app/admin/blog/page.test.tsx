import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import type { BlogPost } from "@/lib/types"
import BlogAdminPage from "./page"

let approve = false
const agent = createAgent({ allow: (step) => !step.confirm || approve })

const POST: BlogPost = {
  id: "post-1",
  title: "Summer Outreach",
  slug: "summer-outreach",
  content: "Body text",
  excerpt: "Short text",
  category: "Outreach",
  author: "Jane Doe",
  featured_image: null,
  published: true,
  reading_time: 4,
  created_at: "2026-06-01T00:00:00Z",
  updated_at: "2026-06-01T00:00:00Z",
}

type Handler = (init?: RequestInit) => Response
let routes: Record<string, Handler>
let fetchMock: ReturnType<typeof vi.fn>
let alertSpy: ReturnType<typeof vi.spyOn>
let confirmSpy: ReturnType<typeof vi.spyOn>

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

beforeEach(() => {
  approve = false
  routes = {
    "GET /api/admin/blog": () => json([POST]),
  }
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${url}`
    const handler = routes[key]
    if (!handler) throw new Error(`No mock for ${key}`)
    return handler(init)
  })
  vi.stubGlobal("fetch", fetchMock)
  alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {})
  confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true)
})

afterEach(() => {
  expect(alertSpy).not.toHaveBeenCalled()
  expect(confirmSpy).not.toHaveBeenCalled()
  alertSpy.mockRestore()
  confirmSpy.mockRestore()
  vi.unstubAllGlobals()
})

function calls(method: string, url: string) {
  return fetchMock.mock.calls.filter(
    ([callUrl, init]) => callUrl === url && (init?.method ?? "GET") === method
  )
}

async function renderPage() {
  render(<BlogAdminPage />)
  await screen.findByText("Summer Outreach")
}

async function openNewForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "+ New Post" }))
  return screen.findByRole("form", { name: "Create New Blog Post" })
}

test("Delete opens a dialog that names the post, and Cancel sends nothing and returns focus", async () => {
  const user = userEvent.setup()
  await renderPage()

  const trigger = screen.getByRole("button", { name: "Delete Summer Outreach" })
  await user.click(trigger)
  const dialog = await screen.findByRole("alertdialog")
  const titleId = dialog.getAttribute("aria-labelledby")!
  expect(document.getElementById(titleId)!.textContent).toBe("Delete “Summer Outreach”?")

  await user.click(within(dialog).getByRole("button", { name: "Keep post" }))
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
  expect(calls("DELETE", "/api/admin/blog")).toHaveLength(0)
  await waitFor(() => expect(document.activeElement).toBe(trigger))
  expect(screen.getByText("Summer Outreach")).toBeTruthy()
})

test("Delete forever sends one DELETE request, removes the row and focuses + New Post", async () => {
  routes["DELETE /api/admin/blog"] = () => json({ success: true })
  const user = userEvent.setup()
  await renderPage()

  await user.click(screen.getByRole("button", { name: "Delete Summer Outreach" }))
  const dialog = await screen.findByRole("alertdialog")
  await user.click(within(dialog).getByRole("button", { name: "Delete forever" }))

  await waitFor(() =>
    expect(screen.queryByRole("cell", { name: "Summer Outreach" })).toBeNull()
  )
  const deletes = calls("DELETE", "/api/admin/blog")
  expect(deletes).toHaveLength(1)
  expect(JSON.parse(deletes[0][1].body)).toEqual({ id: "post-1" })
  expect(await screen.findByText("Post deleted.")).toBeTruthy()
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "+ New Post" }))
  )
})

test("deleting a post moves focus to the next Delete button", async () => {
  const second = { ...POST, id: "post-2", title: "Fall Party" }
  routes["GET /api/admin/blog"] = () => json([POST, second])
  routes["DELETE /api/admin/blog"] = () => json({ success: true })
  const user = userEvent.setup()
  await renderPage()

  await user.click(screen.getByRole("button", { name: "Delete Summer Outreach" }))
  const dialog = await screen.findByRole("alertdialog")
  await user.click(within(dialog).getByRole("button", { name: "Delete forever" }))

  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Delete Fall Party" })
    )
  )
  expect(calls("DELETE", "/api/admin/blog")).toHaveLength(1)
})

test("a new post sends the same JSON body as before", async () => {
  routes["POST /api/admin/blog"] = (init) =>
    json({ ...POST, ...JSON.parse(String(init!.body)), id: "post-2" }, 201)
  const user = userEvent.setup()
  await renderPage()
  const form = await openNewForm(user)

  await user.type(within(form).getByLabelText("Title"), "Fall Party!")
  await user.type(within(form).getByLabelText("Author"), "Sam Lee")
  await user.type(within(form).getByLabelText("Excerpt"), "Come")
  await user.type(within(form).getByLabelText("Content (Markdown)"), "Hello")
  await user.type(within(form).getByLabelText("Reading time (minutes)"), "3")
  await user.click(within(form).getByRole("switch", { name: "Published" }))
  await user.click(within(form).getByRole("button", { name: "Save Post" }))

  await waitFor(() => expect(calls("POST", "/api/admin/blog")).toHaveLength(1))
  const [, init] = calls("POST", "/api/admin/blog")[0]
  expect(init.headers).toEqual({ "Content-Type": "application/json" })
  expect(JSON.parse(init.body)).toEqual({
    title: "Fall Party!",
    slug: "fall-party",
    content: "Hello",
    excerpt: "Come",
    category: "Outreach",
    author: "Sam Lee",
    featured_image: null,
    published: true,
    reading_time: 3,
  })
  expect(await screen.findByText("Post saved.")).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("form")).toBeNull())
})

test("a 401 on save shows the session notice and keeps the typed values", async () => {
  routes["POST /api/admin/blog"] = () => json({ error: "Unauthorized" }, 401)
  const user = userEvent.setup()
  await renderPage()
  const form = await openNewForm(user)

  await user.type(within(form).getByLabelText("Title"), "Draft title")
  await user.type(within(form).getByLabelText("Author"), "Sam Lee")
  await user.type(within(form).getByLabelText("Content (Markdown)"), "Unsaved body")
  await user.click(within(form).getByRole("button", { name: "Save Post" }))

  const notice = await screen.findByText(/Your session ended\./)
  expect(notice.closest('[role="alert"]')).toBeTruthy()
  expect(screen.getByRole("link", { name: "Sign in again." }).getAttribute("href")).toBe(
    "/admin/login?redirect=%2Fadmin%2Fblog"
  )
  expect(within(form).getByLabelText<HTMLInputElement>("Title").value).toBe("Draft title")
  expect(within(form).getByLabelText<HTMLInputElement>("Author").value).toBe("Sam Lee")
  expect(within(form).getByLabelText<HTMLTextAreaElement>("Content (Markdown)").value).toBe(
    "Unsaved body"
  )
})

test("an upload failure shows the server error in a toast", async () => {
  routes["POST /api/admin/upload"] = () =>
    json({ error: "File too large. Maximum size is 5MB" }, 400)
  // The native file input is visually hidden, so skip the pointer check for it.
  const user = userEvent.setup({ pointerEventsCheck: 0 })
  await renderPage()
  const form = await openNewForm(user)

  const field = within(form).getByLabelText("Featured image").closest('[data-slot="field"]')!
  const input = field.querySelector<HTMLInputElement>('input[type="file"]')!
  await user.upload(input, new File(["x"], "cover.png", { type: "image/png" }))

  expect(await screen.findByText("File too large. Maximum size is 5MB")).toBeTruthy()
  expect(calls("POST", "/api/admin/upload")).toHaveLength(1)
  expect(form.querySelector('img[alt="Featured preview"]')).toBeNull()
})

test("a 401 on upload shows the session notice", async () => {
  routes["POST /api/admin/upload"] = () => json({ error: "Unauthorized" }, 401)
  const user = userEvent.setup({ pointerEventsCheck: 0 })
  await renderPage()
  const form = await openNewForm(user)
  await user.type(within(form).getByLabelText("Title"), "Kept")

  const field = within(form).getByLabelText("Featured image").closest('[data-slot="field"]')!
  const input = field.querySelector<HTMLInputElement>('input[type="file"]')!
  await user.upload(input, new File(["x"], "cover.png", { type: "image/png" }))

  expect(await screen.findByText(/Your session ended\./)).toBeTruthy()
  expect(within(form).getByLabelText<HTMLInputElement>("Title").value).toBe("Kept")
})

test("an agent can find and fill every field, and delete needs a person", async () => {
  routes["DELETE /api/admin/blog"] = () => json({ success: true })
  const user = userEvent.setup()
  await renderPage()
  await openNewForm(user)

  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of [
    "Title",
    "Slug",
    "Category",
    "Author",
    "Featured image Choose image",
    "Excerpt",
    "Content (Markdown)",
    "Reading time (minutes)",
    "Published",
    "Save Post",
    "Delete Summer Outreach",
  ]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }

  const result = await agent.act({
    steps: [
      { ref: "Title", action: "setValue", args: ["Agent post"] },
      { ref: "Category", action: "setValue", args: ["Leadership"] },
      { ref: "Author", action: "setValue", args: ["Agent"] },
      { ref: "Published", action: "setChecked", args: [true] },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect(screen.getByLabelText<HTMLInputElement>("Title").value).toBe("Agent post")
  expect(screen.getByRole("switch", { name: "Published" }).getAttribute("aria-checked")).toBe(
    "true"
  )

  const remove = {
    steps: [{ ref: "Delete Summer Outreach", action: "press", args: ["Delete forever"] }],
  }
  expect((await agent.act(remove)).ok).toBe(false)
  expect(calls("DELETE", "/api/admin/blog")).toHaveLength(0)
  approve = true
  const removed = await agent.act(remove)
  expect(removed.ok, removed.error?.message).toBe(true)
  await waitFor(() => expect(calls("DELETE", "/api/admin/blog")).toHaveLength(1))
})

test("a failed list load shows an error toast and no empty text", async () => {
  routes["GET /api/admin/blog"] = () => json({ error: "Database error" }, 500)
  render(<BlogAdminPage />)

  expect(await screen.findByText("Database error")).toBeTruthy()
  expect(screen.queryByText(/No blog posts yet\./)).toBeNull()
  expect(screen.queryByText(/Your session ended\./)).toBeNull()
})

test("a list load that throws shows an error toast and no empty text", async () => {
  routes["GET /api/admin/blog"] = () => {
    throw new Error("network")
  }
  render(<BlogAdminPage />)

  expect(await screen.findByText("We could not load the blog posts. Try again.")).toBeTruthy()
  expect(screen.queryByText(/No blog posts yet\./)).toBeNull()
})

test("an empty list shows the empty text", async () => {
  routes["GET /api/admin/blog"] = () => json([])
  render(<BlogAdminPage />)

  expect(await screen.findByText("No blog posts yet. Create your first one.")).toBeTruthy()
})

test("a successful save after a 401 hides the session notice", async () => {
  let status = 401
  routes["POST /api/admin/blog"] = () =>
    status === 401
      ? json({ error: "Unauthorized" }, 401)
      : json({ ...POST, id: "post-2", title: "Draft title" })
  const user = userEvent.setup()
  await renderPage()
  const form = await openNewForm(user)

  await user.type(within(form).getByLabelText("Title"), "Draft title")
  await user.type(within(form).getByLabelText("Author"), "Sam Lee")
  await user.type(within(form).getByLabelText("Content (Markdown)"), "Body")
  await user.click(within(form).getByRole("button", { name: "Save Post" }))
  expect(await screen.findByText(/Your session ended\./)).toBeTruthy()

  status = 200
  await user.click(within(form).getByRole("button", { name: "Save Post" }))
  expect(await screen.findByText("Post saved.")).toBeTruthy()
  expect(screen.queryByText(/Your session ended\./)).toBeNull()
})

test("a successful delete after a 401 hides the session notice", async () => {
  let status = 401
  routes["DELETE /api/admin/blog"] = () =>
    status === 401 ? json({ error: "Unauthorized" }, 401) : json({ success: true })
  const user = userEvent.setup()
  await renderPage()

  for (const next of [200, 0]) {
    await user.click(screen.getByRole("button", { name: "Delete Summer Outreach" }))
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: "Delete forever" }))
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
    if (next) {
      expect(await screen.findByText(/Your session ended\./)).toBeTruthy()
      status = next
    }
  }

  expect(await screen.findByText("Post deleted.")).toBeTruthy()
  expect(screen.queryByText(/Your session ended\./)).toBeNull()
})
