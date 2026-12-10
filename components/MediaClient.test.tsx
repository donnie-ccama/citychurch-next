import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { expect, test } from "vitest"

import type { MediaItem } from "@/lib/types"
import MediaClient from "./MediaClient"

const items = [
  { id: "1", media_type: "photo", title: "Easter photo", description: "d1", url: "" },
  { id: "2", media_type: "training_video", title: "Intro video", description: "d2", url: "" },
  { id: "3", media_type: "podcast", title: "Week one podcast", description: "d3", url: "" },
] as unknown as MediaItem[]

test("arrow keys move between the tabs and change the content", async () => {
  const user = userEvent.setup()
  render(<MediaClient mediaItems={items} />)
  const photos = screen.getByRole("tab", { name: "Photos" })
  expect(photos.getAttribute("aria-selected")).toBe("true")
  expect(screen.queryByText("Easter photo")).not.toBeNull()

  photos.focus()
  await user.keyboard("{ArrowRight}")
  const videos = screen.getByRole("tab", { name: "Training Videos" })
  expect(videos.getAttribute("aria-selected")).toBe("true")
  expect(document.activeElement).toBe(videos)
  expect(screen.queryByText("Easter photo")).toBeNull()
  expect(screen.queryByText("Intro video")).not.toBeNull()

  await user.keyboard("{ArrowRight}")
  expect(screen.getByRole("tab", { name: "Podcasts" }).getAttribute("aria-selected")).toBe("true")
  expect(screen.queryByText("Week one podcast")).not.toBeNull()
})

test("an empty tab shows the empty text", async () => {
  const user = userEvent.setup()
  render(<MediaClient mediaItems={[]} />)
  expect(screen.queryByText("No items available in this category yet.")).not.toBeNull()
  await user.click(screen.getByRole("tab", { name: "Podcasts" }))
  expect(screen.queryByText("No items available in this category yet.")).not.toBeNull()
})

test("an agent can find the tabs and switch to one", async () => {
  const agent = createAgent({ allow: () => true })
  render(<MediaClient mediaItems={items} />)
  const entries = agent.snapshot().filter((e) => !e.offPage && e.component !== "closed")
  for (const e of entries) expect(e.label, `${e.component} has no name`).toBeTruthy()
  const result = await agent.act({
    steps: [{ ref: "Media type", action: "setValue", args: ["podcast"] }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect(screen.queryByText("Week one podcast")).not.toBeNull()
})
