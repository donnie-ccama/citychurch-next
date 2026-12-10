import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import PhotoCarousel from "./PhotoCarousel"

const agent = createAgent()
const fetchMock = vi.fn()

const photos = [
  { id: "a", name: "a.jpg", src: "/api/carousel/image?id=a", alt: "Kids at camp" },
  { id: "b", name: "b.jpg", src: "/api/carousel/image?id=b", alt: "Serving lunch" },
  { id: "c", name: "c.jpg", src: "/api/carousel/image?id=c", alt: "Christmas party" },
]

function stubMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: reduce && query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }))
  )
}

// jsdom has no layout, so give the viewport 400 px and each slide 400 px.
function stubLayout() {
  const slide = (el: HTMLElement) =>
    el.getAttribute("data-slot") === "carousel-item"
  const index = (el: HTMLElement) =>
    Array.from(el.parentElement?.children ?? []).indexOf(el)
  const define = (name: string, get: (this: HTMLElement) => number) =>
    vi.spyOn(HTMLElement.prototype, name as "offsetWidth", "get").mockImplementation(get)
  define("offsetWidth", function () {
    return slide(this) ? 400 : 0
  })
  define("offsetHeight", function () {
    return slide(this) ? 225 : 0
  })
  define("offsetLeft", function () {
    return slide(this) ? index(this) * 400 : 0
  })
  define("clientWidth", function () {
    return this.getAttribute("data-slot") === "carousel-viewport" ? 400 : 0
  })
  define("scrollWidth", function () {
    return this.getAttribute("data-slot") === "carousel-viewport"
      ? photos.length * 400
      : 0
  })
}

beforeEach(() => {
  stubLayout()
  vi.useFakeTimers({ shouldAdvanceTime: true })
  stubMotion(false)
  vi.stubGlobal("fetch", fetchMock)
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify({ photos }), { status: 200 })
  )
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  fetchMock.mockReset()
})

async function show(extra?: React.ReactNode) {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(
    <>
      {extra}
      <PhotoCarousel />
    </>
  )
  await screen.findByRole("button", { name: "Next photo" })
  return user
}

async function wait(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

function selectedPhoto() {
  const tabs = screen.getAllByRole("tab")
  return tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true") + 1
}

function root() {
  return document.querySelector('[data-slot="carousel"]') as HTMLElement
}

test("loads the photos from the same API with the same alt text and loading", async () => {
  await show()
  expect(fetchMock).toHaveBeenCalledWith("/api/carousel")
  const images = document.querySelectorAll<HTMLImageElement>(
    '[data-slot="carousel-item"] img'
  )
  expect([...images].map((img) => img.getAttribute("src"))).toEqual(
    photos.map((photo) => photo.src)
  )
  expect([...images].map((img) => img.alt)).toEqual(photos.map((p) => p.alt))
  expect([...images].map((img) => img.getAttribute("loading"))).toEqual([
    "eager",
    "lazy",
    "lazy",
  ])
})

test("previous, next, the play toggle and each indicator have names", async () => {
  await show()
  expect(screen.getByRole("button", { name: "Previous photo" })).toBeTruthy()
  expect(screen.getByRole("button", { name: "Next photo" })).toBeTruthy()
  expect(
    screen.getByRole("button", { name: /^(Pause|Play) photo rotation$/ })
  ).toBeTruthy()
  for (const n of [1, 2, 3]) {
    expect(screen.getByRole("tab", { name: `Go to photo ${n}` })).toBeTruthy()
  }
})

test("it rotates every 5 seconds and loops back to the first photo", async () => {
  await show()
  expect(selectedPhoto()).toBe(1)
  await wait(5100)
  expect(selectedPhoto()).toBe(2)
  await wait(5000)
  expect(selectedPhoto()).toBe(3)
  await wait(5000)
  expect(selectedPhoto()).toBe(1)
})

test("the play toggle pauses and resumes rotation", async () => {
  const user = await show()
  expect(root().hasAttribute("data-playing")).toBe(true)
  await user.click(
    screen.getByRole("button", { name: "Pause photo rotation" })
  )
  expect(root().hasAttribute("data-playing")).toBe(false)
  await wait(12000)
  expect(selectedPhoto()).toBe(1)
  await user.click(screen.getByRole("button", { name: "Play photo rotation" }))
  await user.unhover(screen.getByRole("button", { name: "Pause photo rotation" }))
  expect(root().hasAttribute("data-playing")).toBe(true)
  await wait(5100)
  expect(selectedPhoto()).toBe(2)
})

test("focus inside the carousel pauses rotation", async () => {
  const user = await show()
  await user.tab()
  await user.tab()
  expect(root().hasAttribute("data-playing")).toBe(false)
  await wait(12000)
  expect(selectedPhoto()).toBe(1)
})

test("ArrowRight in an email input does not move the slides", async () => {
  const user = await show(<input aria-label="Email address" type="email" />)
  const input = screen.getByLabelText("Email address")
  await user.click(input)
  await user.keyboard("{ArrowRight}{ArrowRight}")
  expect(selectedPhoto()).toBe(1)
})

test("prefers-reduced-motion starts the carousel paused", async () => {
  stubMotion(true)
  await show()
  expect(root().hasAttribute("data-playing")).toBe(false)
  await wait(12000)
  expect(selectedPhoto()).toBe(1)
  expect(
    screen.getByRole("button", { name: "Play photo rotation" })
  ).toBeTruthy()
})

test("opening a photo shows it in the lightbox and pauses rotation until it closes", async () => {
  const user = await show()
  await wait(5100)
  expect(selectedPhoto()).toBe(2)
  await user.click(
    screen.getByRole("button", { name: "View larger: Serving lunch" })
  )
  expect(document.body.textContent).toContain("Serving lunch")
  expect(document.querySelectorAll('img[alt="Serving lunch"]').length).toBe(2)
  expect(root().hasAttribute("data-playing")).toBe(false)
  await wait(12000)
  expect(selectedPhoto()).toBe(2)
  await user.keyboard("{Escape}")
  expect(document.querySelectorAll('img[alt="Serving lunch"]').length).toBe(1)
  expect(root().hasAttribute("data-playing")).toBe(true)
})

test("closing the lightbox after Next returns focus to the photo button that opened it", async () => {
  const user = await show()
  await wait(5100)
  const opener = screen.getByRole("button", { name: "View larger: Serving lunch" })
  await user.click(opener)
  const dialog = await screen.findByRole("dialog", { name: "Serving lunch" })
  await user.click(within(dialog).getByRole("button", { name: "Next photo" }))
  await screen.findByRole("dialog", { name: "Christmas party" })
  await user.keyboard("{Escape}")
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(opener))
})

test("focus returns to the opener even when the click did not focus it", async () => {
  const user = await show()
  await wait(5100)
  const opener = screen.getByRole("button", { name: "View larger: Serving lunch" })
  // Safari does not focus a button on a mouse click.
  opener.addEventListener("mousedown", (e) => e.preventDefault())
  await user.click(opener)
  await screen.findByRole("dialog")
  await user.keyboard("{Escape}")
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(opener))
})

test("closing the lightbox keeps a pause the user chose", async () => {
  const user = await show()
  await user.click(screen.getByRole("button", { name: "Pause photo rotation" }))
  await user.click(
    screen.getByRole("button", { name: "View larger: Kids at camp" })
  )
  await user.keyboard("{Escape}")
  expect(root().hasAttribute("data-playing")).toBe(false)
})

test("renders nothing when the API returns no photos", async () => {
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify({ photos: [] }), { status: 200 })
  )
  const { container } = render(<PhotoCarousel />)
  await waitFor(() => expect(container.firstChild).toBeNull())
})

test("an agent can find and use every control", async () => {
  await show()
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
  // Previous, Next, the toggle and the indicators belong to the carousel entry.
  const gallery = "Photo gallery from Citychurch"
  expect(labels).toContain(gallery)
  const actions = components.find((entry) => entry.label === gallery)?.actions
  expect(actions).toEqual(
    expect.arrayContaining(["next", "previous", "setPage", "pause"])
  )
  const result = await agent.act({
    steps: [
      { ref: gallery, action: "setPage", args: [2] },
      { ref: gallery, action: "pause" },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect(selectedPhoto()).toBe(2)
  expect(root().hasAttribute("data-playing")).toBe(false)
})
