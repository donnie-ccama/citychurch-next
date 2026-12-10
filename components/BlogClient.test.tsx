import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { expect, test, vi } from "vitest"

import type { BlogPost } from "@/lib/types"
import BlogClient from "./BlogClient"

vi.mock("./BlogCard", () => ({
  default: ({ title }: { title: string }) => <article>{title}</article>,
}))

const posts = [
  { id: "1", title: "Outreach post", category: "Outreach" },
  { id: "2", title: "Film post", category: "Documentary" },
] as unknown as BlogPost[]

test("arrow keys move between the categories and change the list", async () => {
  const user = userEvent.setup()
  render(<BlogClient posts={posts} />)
  const all = screen.getByRole("tab", { name: "All" })
  expect(all.getAttribute("aria-selected")).toBe("true")
  expect(screen.queryByText("Outreach post")).not.toBeNull()
  expect(screen.queryByText("Film post")).not.toBeNull()

  all.focus()
  await user.keyboard("{ArrowRight}")
  const outreach = screen.getByRole("tab", { name: "Outreach" })
  expect(outreach.getAttribute("aria-selected")).toBe("true")
  expect(document.activeElement).toBe(outreach)
  expect(screen.queryByText("Outreach post")).not.toBeNull()
  expect(screen.queryByText("Film post")).toBeNull()
})

test("an empty category shows the empty text", async () => {
  const user = userEvent.setup()
  render(<BlogClient posts={posts} />)
  await user.click(screen.getByRole("tab", { name: "Leadership" }))
  expect(screen.queryByText("No articles in the Leadership category yet.")).not.toBeNull()
})

test("an agent can find the tabs and switch to one", async () => {
  const agent = createAgent({ allow: () => true })
  render(<BlogClient posts={posts} />)
  const entries = agent.snapshot().filter((e) => !e.offPage && e.component !== "closed")
  for (const e of entries) expect(e.label, `${e.component} has no name`).toBeTruthy()
  const result = await agent.act({
    steps: [{ ref: "Blog category", action: "setValue", args: ["Documentary"] }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect(screen.getByRole("tab", { name: "Documentary" }).getAttribute("aria-selected")).toBe("true")
  await waitFor(() => expect(screen.getByRole("tabpanel").textContent).toBe("Film post"))
})
