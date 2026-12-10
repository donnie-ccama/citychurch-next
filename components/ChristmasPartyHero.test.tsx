import { render, screen } from "@testing-library/react"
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
  HTMLMediaElement.prototype.pause = pause
  HTMLMediaElement.prototype.play = play
  mockMotion(false)
})

test("the pause toggle calls video.pause() then video.play()", async () => {
  const user = userEvent.setup()
  render(<ChristmasPartyHeroVideo />)
  const toggle = screen.getByRole("button", { name: "Pause video" })
  expect(toggle.getAttribute("aria-pressed")).toBe("false")
  await user.click(toggle)
  expect(pause).toHaveBeenCalledTimes(1)
  expect(toggle.getAttribute("aria-pressed")).toBe("true")
  await user.click(toggle)
  expect(play).toHaveBeenCalledTimes(1)
  expect(toggle.getAttribute("aria-pressed")).toBe("false")
})

test("reduced motion pauses the video and shows the paused state", async () => {
  mockMotion(true)
  render(<ChristmasPartyHeroVideo />)
  const toggle = screen.getByRole("button", { name: "Pause video" })
  await vi.waitFor(() => expect(toggle.getAttribute("aria-pressed")).toBe("true"))
  expect(pause).toHaveBeenCalled()
  expect(play).not.toHaveBeenCalled()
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
  const result = await agent.act({
    steps: [{ ref: "Pause video", action: "toggle" }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect(pause).toHaveBeenCalled()
})
