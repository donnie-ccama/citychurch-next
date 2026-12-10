import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { useState } from "react"
import { afterEach, expect, test, vi } from "vitest"
import PhotoLightbox from "./PhotoLightbox"

const agent = createAgent()
const writeText = vi.fn()

const photos = [
  { id: "a", name: "a.jpg", src: "/api/carousel/image?id=a", alt: "Kids at camp" },
  { id: "b", name: "b.jpg", src: "/api/carousel/image?id=b", alt: "Serving lunch" },
  { id: "c", name: "c.jpg", src: "/api/carousel/image?id=c", alt: "Christmas party" },
]

afterEach(() => {
  vi.unstubAllGlobals()
  writeText.mockReset()
})

// Mounts the lightbox only while an index is set, as PhotoCarousel does.
function Harness({ start = 1 }: { start?: number }) {
  const [index, setIndex] = useState<number | null>(null)
  return (
    <>
      <button onClick={() => setIndex(start)}>Open photo</button>
      {index !== null && (
        <PhotoLightbox
          photo={photos[index]}
          onClose={() => setIndex(null)}
          onPrev={() => setIndex(index - 1)}
          onNext={() => setIndex(index + 1)}
          hasPrev={index > 0}
          hasNext={index < photos.length - 1}
        />
      )}
    </>
  )
}

async function open(start = 1) {
  const user = userEvent.setup()
  render(<Harness start={start} />)
  const opener = screen.getByRole("button", { name: "Open photo" })
  await user.click(opener)
  return { user, opener }
}

test("it opens as a named dialog and keeps focus inside", async () => {
  const { user } = await open()
  const dialog = await screen.findByRole("dialog", { name: "Serving lunch" })
  await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true))
  for (let i = 0; i < 8; i++) {
    await user.tab()
    expect(dialog.contains(document.activeElement)).toBe(true)
  }
})

test("Escape closes it and focus returns to the opener", async () => {
  const { user, opener } = await open()
  await screen.findByRole("dialog")
  await user.keyboard("{Escape}")
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(opener))
})

test("the Close button closes it and focus returns to the opener", async () => {
  const { user, opener } = await open()
  await user.click(await screen.findByRole("button", { name: "Close" }))
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(opener))
})

test("a click on the dark area closes it and a click on the image does not", async () => {
  const { user, opener } = await open()
  const dialog = await screen.findByRole("dialog")
  await user.click(dialog.querySelector("img") as HTMLElement)
  expect(screen.queryByRole("dialog")).toBeTruthy()
  await user.click(dialog)
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(opener))
})

test("arrow keys and the arrow buttons move between photos", async () => {
  const { user } = await open()
  await screen.findByRole("dialog", { name: "Serving lunch" })
  await user.keyboard("{ArrowRight}")
  await screen.findByRole("dialog", { name: "Christmas party" })
  expect(screen.queryByRole("button", { name: "Next photo" })).toBeNull()
  await user.keyboard("{ArrowLeft}")
  await screen.findByRole("dialog", { name: "Serving lunch" })
  await user.click(screen.getByRole("button", { name: "Previous photo" }))
  await screen.findByRole("dialog", { name: "Kids at camp" })
  expect(screen.queryByRole("button", { name: "Previous photo" })).toBeNull()
  await user.keyboard("{ArrowLeft}")
  expect(screen.getByRole("dialog", { name: "Kids at camp" })).toBeTruthy()
})

test("the download link points at the download route with a clean name", async () => {
  await open()
  const link = await screen.findByRole("link", { name: /Download/ })
  expect(link.getAttribute("href")).toBe(
    "/api/carousel/image?id=b&download=1&name=serving-lunch"
  )
  expect(link.hasAttribute("download")).toBe(true)
})

test("Copy Link copies the share URL and shows a Link copied toast", async () => {
  const { user } = await open()
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  })
  writeText.mockResolvedValue(undefined)
  await user.click(await screen.findByRole("button", { name: /Copy Link/ }))
  expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/?photo=b`)
  expect(await screen.findByText("Link copied")).toBeTruthy()
  expect(screen.getByRole("dialog")).toBeTruthy()
})

test("a failed copy shows an error toast", async () => {
  const { user } = await open()
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  })
  writeText.mockRejectedValue(new Error("denied"))
  await user.click(await screen.findByRole("button", { name: /Copy Link/ }))
  expect(await screen.findByText("Could not copy link")).toBeTruthy()
})

test("an agent can find and use every control", async () => {
  await open()
  await screen.findByRole("dialog")
  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(
      entry.label,
      `${entry.component} ${entry.ref} has no name`
    ).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  expect(labels).toContain("Serving lunch")
  const result = await agent.act({
    steps: [{ ref: "Serving lunch", action: "close" }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
})
