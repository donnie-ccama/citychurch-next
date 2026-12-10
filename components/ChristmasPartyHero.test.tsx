import { act, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { beforeEach, expect, test, vi } from "vitest"
import ChristmasPartyHeroVideo from "./ChristmasPartyHeroVideo"

const pause = vi.fn()
const play = vi.fn(() => Promise.resolve())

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
  pause.mockClear()
  play.mockClear()
  HTMLMediaElement.prototype.pause = function (this: HTMLMediaElement) {
    pause()
    this.dispatchEvent(new Event("pause"))
  }
  HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
    play()
    this.dispatchEvent(new Event("play"))
    return Promise.resolve()
  }
  mockMotion(false)
})

test("the video does not use the autoplay attribute", () => {
  render(<ChristmasPartyHeroVideo />)
  const video = document.querySelector("video")!
  expect(video.autoplay).toBe(false)
  expect(video.hasAttribute("autoplay")).toBe(false)
})

test("play() runs at mount only when motion is allowed", async () => {
  render(<ChristmasPartyHeroVideo />)
  await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(1))
  expect(
    screen.getByRole("button", { name: "Pause video" }).getAttribute("aria-pressed")
  ).toBe("false")
})

test("the pause toggle calls video.pause() then video.play()", async () => {
  const user = userEvent.setup()
  render(<ChristmasPartyHeroVideo />)
  const toggle = screen.getByRole("button", { name: "Pause video" })
  await vi.waitFor(() => expect(toggle.getAttribute("aria-pressed")).toBe("false"))
  await user.click(toggle)
  expect(pause).toHaveBeenCalledTimes(1)
  expect(toggle.getAttribute("aria-pressed")).toBe("true")
  play.mockClear()
  await user.click(toggle)
  expect(play).toHaveBeenCalledTimes(1)
  expect(toggle.getAttribute("aria-pressed")).toBe("false")
})

test("reduced motion never plays and shows the paused state", () => {
  mockMotion(true)
  render(<ChristmasPartyHeroVideo />)
  const toggle = screen.getByRole("button", { name: "Pause video" })
  expect(toggle.getAttribute("aria-pressed")).toBe("true")
  expect(play).not.toHaveBeenCalled()
})

test("the toggle follows the video events when playback is blocked", async () => {
  HTMLMediaElement.prototype.play = function () {
    play()
    return Promise.reject(new Error("blocked"))
  }
  render(<ChristmasPartyHeroVideo />)
  const toggle = screen.getByRole("button", { name: "Pause video" })
  await vi.waitFor(() => expect(play).toHaveBeenCalled())
  expect(toggle.getAttribute("aria-pressed")).toBe("true")
  const video = document.querySelector("video")!
  act(() => {
    fireEvent.play(video)
  })
  expect(toggle.getAttribute("aria-pressed")).toBe("false")
  act(() => {
    fireEvent.pause(video)
  })
  expect(toggle.getAttribute("aria-pressed")).toBe("true")
})

test("an agent can find and press the pause toggle", async () => {
  const agent = createAgent()
  render(<ChristmasPartyHeroVideo />)
  const entries = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of entries) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  expect(entries.map((entry) => entry.label)).toContain("Pause video")
  await vi.waitFor(() => expect(play).toHaveBeenCalled())
  const result = await agent.act({
    steps: [{ ref: "Pause video", action: "toggle" }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect(pause).toHaveBeenCalled()
})
