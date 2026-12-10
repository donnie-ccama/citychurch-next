import { render, screen } from "@testing-library/react"
import { createAgent } from "@ui-sdk/react/agent"
import { beforeEach, expect, test, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  setMuted: vi.fn(() => Promise.resolve()),
  setVolume: vi.fn(() => Promise.resolve()),
  elements: [] as unknown[],
  ready: vi.fn(() => Promise.resolve()),
}))

vi.mock("@vimeo/player", () => ({
  default: class {
    constructor(el: unknown) {
      mocks.elements.push(el)
    }
    on() {}
    off() {}
    ready = mocks.ready
    setMuted = mocks.setMuted
    setVolume = mocks.setVolume
    getMuted() {
      return Promise.resolve(true)
    }
    destroy() {
      return Promise.resolve()
    }
  },
}))
vi.mock("next/link", () => ({
  default: ({ children, ...props }: Record<string, unknown>) => (
    <a {...props}>{children as React.ReactNode}</a>
  ),
}))

beforeEach(() => {
  mocks.elements.length = 0
  mocks.setMuted.mockClear()
  mocks.setVolume.mockClear()
})

import VideoEmbed from "./VideoEmbed"
import SermonPlayer from "./SermonPlayer"
import SermonCard from "./SermonCard"

const sermon = {
  id: "1",
  title: "Hope",
  speaker: "Pastor",
  series: null,
  sermon_date: "2026-01-04",
  video_url: "https://www.youtube.com/embed/abc",
  description: null,
} as unknown as Parameters<typeof SermonCard>[0]

function expectLazyTitled(container: HTMLElement) {
  const frames = container.querySelectorAll("iframe")
  expect(frames.length).toBeGreaterThan(0)
  for (const frame of frames) {
    expect(frame.getAttribute("loading")).toBe("lazy")
    expect(frame.getAttribute("title")?.trim()).toBeTruthy()
  }
}

test("VideoEmbed iframe is lazy and titled", () => {
  const { container } = render(
    <VideoEmbed url="https://player.vimeo.com/video/1" title="Easter" />
  )
  expectLazyTitled(container)
})

test("SermonPlayer iframe is lazy and titled", () => {
  const { container } = render(<SermonPlayer vimeoId="1" title="Hope" />)
  expectLazyTitled(container)
})

test("SermonCard iframe is lazy, titled and keeps src and allow", () => {
  const { container } = render(<SermonCard {...sermon} />)
  expectLazyTitled(container)
  const frame = container.querySelector("iframe")!
  expect(frame.getAttribute("src")).toBe("https://www.youtube.com/embed/abc")
  expect(frame.getAttribute("allow")).toBe(
    "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
  )
})

test("SermonPlayer sets up the Vimeo player on the iframe and unmutes", async () => {
  const { container } = render(<SermonPlayer vimeoId="1" title="Hope" />)
  expect(mocks.elements[0]).toBe(container.querySelector("iframe"))
  const agent = createAgent()
  const names = agent.snapshot().map((entry) => entry.label)
  expect(names).toContain("Tap to unmute")
  const result = await agent.act({
    steps: [{ ref: "Tap to unmute", action: "press" }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect(mocks.setMuted).toHaveBeenCalledWith(false)
  expect(mocks.setVolume).toHaveBeenCalledWith(1)
  await vi.waitFor(() =>
    expect(screen.queryByRole("button", { name: "Tap to unmute" })).toBeNull()
  )
})

test("an empty title falls back to a non-empty iframe title", () => {
  const a = render(<VideoEmbed url="https://player.vimeo.com/video/1" title="" />)
  expect(a.container.querySelector("iframe")?.getAttribute("title")).toBeTruthy()
  a.unmount()
  const b = render(<SermonPlayer vimeoId="1" title="" />)
  expect(b.container.querySelector("iframe")?.getAttribute("title")).toBeTruthy()
  b.unmount()
  const c = render(<SermonCard {...sermon} title="" />)
  expect(c.container.querySelector("iframe")?.getAttribute("title")).toBeTruthy()
})
