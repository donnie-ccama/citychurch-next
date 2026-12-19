import { render, screen } from "@testing-library/react"
import { expect, test } from "vitest"

import ChristmasInvitePage, { metadata } from "./page"

test("plays the vertical invite inline with captions", () => {
  const { container } = render(<ChristmasInvitePage />)
  const video = container.querySelector("video")
  expect(video).not.toBeNull()
  expect(video?.hasAttribute("playsinline")).toBe(true)
  expect(video?.getAttribute("poster")).toBe("/images/christmas-invite-2026-poster.jpg")
  expect(container.querySelector("source")?.getAttribute("src")).toBe("/videos/christmas-invite-2026.mp4")
  expect(container.querySelector("track")?.getAttribute("src")).toBe("/videos/christmas-invite-2026.vtt")
})

test("shows the Sunday times and links to directions and the visit page", () => {
  render(<ChristmasInvitePage />)
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1)
  expect(screen.getByText("Christmas brunch in the Cafe")).toBeTruthy()
  expect(screen.getByText("Worship and a Christmas message")).toBeTruthy()
  expect(screen.getByRole("link", { name: "Plan your visit" }).getAttribute("href")).toBe("/visit")
  expect(screen.getByRole("link", { name: "Get directions" }).getAttribute("href")).toContain("google.com/maps")
})

test("shares with the invite graphic", () => {
  expect(metadata.openGraph?.url).toBe("https://www.citykid.me/christmas-invite")
})
