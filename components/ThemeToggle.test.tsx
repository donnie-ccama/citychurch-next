import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { beforeEach, expect, test, vi } from "vitest"
import ThemeToggle from "./ThemeToggle"

const KEY = "citychurch-theme"
const agent = createAgent()

function stubMatchMedia(matches: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }))
}

beforeEach(() => {
  localStorage.clear()
  document.documentElement.classList.remove("dark")
  stubMatchMedia(false)
})

async function toggle() {
  return screen.findByRole("button", { name: "Dark theme" })
}

test("starts unpressed in the light theme", async () => {
  render(<ThemeToggle />)
  expect((await toggle()).getAttribute("aria-pressed")).toBe("false")
  expect(document.documentElement.classList.contains("dark")).toBe(false)
})

test("a stored dark value sets the initial pressed state", async () => {
  localStorage.setItem(KEY, "dark")
  render(<ThemeToggle />)
  expect((await toggle()).getAttribute("aria-pressed")).toBe("true")
  expect(document.documentElement.classList.contains("dark")).toBe(true)
})

test("a stored light value wins over a dark system theme", async () => {
  localStorage.setItem(KEY, "light")
  stubMatchMedia(true)
  render(<ThemeToggle />)
  expect((await toggle()).getAttribute("aria-pressed")).toBe("false")
})

test("with no stored value, a dark system theme starts pressed", async () => {
  stubMatchMedia(true)
  render(<ThemeToggle />)
  expect((await toggle()).getAttribute("aria-pressed")).toBe("true")
})

test("clicking toggles .dark, aria-pressed and localStorage, with a constant name", async () => {
  render(<ThemeToggle />)
  const button = await toggle()

  await userEvent.click(button)
  expect(button.getAttribute("aria-pressed")).toBe("true")
  expect(document.documentElement.classList.contains("dark")).toBe(true)
  expect(localStorage.getItem(KEY)).toBe("dark")
  expect(screen.getByRole("button", { name: "Dark theme" })).toBe(button)

  await userEvent.click(button)
  expect(button.getAttribute("aria-pressed")).toBe("false")
  expect(document.documentElement.classList.contains("dark")).toBe(false)
  expect(localStorage.getItem(KEY)).toBe("light")
})

test("Space presses the toggle", async () => {
  render(<ThemeToggle />)
  const button = await toggle()
  button.focus()
  await userEvent.keyboard(" ")
  expect(button.getAttribute("aria-pressed")).toBe("true")
})

test("an agent can find and press the theme toggle", async () => {
  render(<ThemeToggle />)
  await toggle()

  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  expect(components.map((entry) => entry.label)).toContain("Dark theme")

  const result = await agent.act({
    steps: [{ ref: "Dark theme", action: "toggle" }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  await waitFor(() =>
    expect(document.documentElement.classList.contains("dark")).toBe(true)
  )
  expect(localStorage.getItem(KEY)).toBe("dark")
})
