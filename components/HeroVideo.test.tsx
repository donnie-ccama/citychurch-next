import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, beforeEach, expect, test, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  pause: vi.fn(() => Promise.resolve()),
  play: vi.fn(() => Promise.resolve()),
  setMuted: vi.fn(() => Promise.resolve()),
  options: [] as Record<string, unknown>[],
}))

vi.mock("@vimeo/player", () => ({
  default: class {
    constructor(_el: unknown, options: Record<string, unknown>) {
      mocks.options.push(options)
    }
    ready() {
      return Promise.resolve()
    }
    pause = mocks.pause
    play = mocks.play
    setMuted = mocks.setMuted
    destroy() {
      return Promise.resolve()
    }
  },
}))
vi.mock("next/navigation", () => ({ usePathname: () => "/" }))

import HeroVideo from "./HeroVideo"

function mockMotion(reduce: boolean) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: reduce && query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}

beforeEach(() => {
  mocks.pause.mockClear()
  mocks.play.mockClear()
  mocks.setMuted.mockClear()
  mocks.options.length = 0
  mockMotion(false)
})
afterEach(() => vi.restoreAllMocks())

function renderHero() {
  render(
    <HeroVideo videoId="123">
      <h1>Welcome</h1>
    </HeroVideo>
  )
  return userEvent.setup()
}

test("the pause toggle calls pause() then play() on the player", async () => {
  const user = renderHero()
  const pause = screen.getByRole("button", { name: "Pause video" })
  expect(pause.getAttribute("aria-pressed")).toBe("false")
  await user.click(pause)
  expect(mocks.pause).toHaveBeenCalledTimes(1)
  expect(pause.getAttribute("aria-pressed")).toBe("true")
  mocks.play.mockClear()
  await user.click(pause)
  expect(mocks.play).toHaveBeenCalledTimes(1)
  expect(pause.getAttribute("aria-pressed")).toBe("false")
})

test("reduced motion starts paused and does not autoplay", async () => {
  mockMotion(true)
  renderHero()
  const pause = screen.getByRole("button", { name: "Pause video" })
  await vi.waitFor(() => expect(pause.getAttribute("aria-pressed")).toBe("true"))
  expect(mocks.options[0].autoplay).toBe(false)
  expect(mocks.play).not.toHaveBeenCalled()
})

test("the mute toggle and a click on the hero stay in sync", async () => {
  const user = renderHero()
  const mute = screen.getByRole("button", { name: "Mute video" })
  expect(mute.getAttribute("aria-pressed")).toBe("true")
  await user.click(mute)
  expect(mocks.setMuted).toHaveBeenLastCalledWith(false)
  expect(mute.getAttribute("aria-pressed")).toBe("false")
  await user.click(screen.getByRole("heading", { name: "Welcome" }))
  expect(mocks.setMuted).toHaveBeenLastCalledWith(true)
  expect(mute.getAttribute("aria-pressed")).toBe("true")
})

test("a click on the pause toggle does not unmute", async () => {
  const user = renderHero()
  await user.click(screen.getByRole("button", { name: "Pause video" }))
  expect(mocks.setMuted).not.toHaveBeenCalledWith(false)
  expect(
    screen.getByRole("button", { name: "Mute video" }).getAttribute("aria-pressed")
  ).toBe("true")
})

test("an agent can find and press both toggles", async () => {
  const agent = createAgent()
  renderHero()
  const labels = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of labels) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const names = labels.map((entry) => entry.label)
  expect(names).toContain("Pause video")
  expect(names).toContain("Mute video")
  const result = await agent.act({
    steps: [{ ref: "Pause video", action: "toggle" }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect(mocks.pause).toHaveBeenCalled()
})
