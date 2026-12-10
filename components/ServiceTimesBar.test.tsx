import { render, screen } from "@testing-library/react"
import { expect, test } from "vitest"
import ServiceTimesBar from "./ServiceTimesBar"
import { CHURCH_ADDRESS, SUNDAY_TIMES, mapUrl } from "@/lib/service-times"

test("shows the Sunday times from the shared source", () => {
  const { container } = render(<ServiceTimesBar />)
  const text = container.textContent ?? ""
  expect(text).toContain(SUNDAY_TIMES.breakfast)
  expect(text).toContain(SUNDAY_TIMES.worshipEnglish)
  expect(text).toContain(SUNDAY_TIMES.worshipSpanish)
})

test("links the address to a map", () => {
  render(<ServiceTimesBar />)
  const link = screen.getByRole("link", { name: CHURCH_ADDRESS })
  expect(link.getAttribute("href")).toBe(mapUrl(CHURCH_ADDRESS))
  expect(link.getAttribute("href")).toContain("google.com/maps/search/?api=1&query=205%20S.%20Polk")
})

test("links Plan Your Visit to /visit", () => {
  render(<ServiceTimesBar />)
  expect(screen.getByRole("link", { name: "Plan Your Visit" }).getAttribute("href")).toBe("/visit")
})
