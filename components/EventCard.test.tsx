import { render, screen } from "@testing-library/react"
import { expect, test } from "vitest"

import type { Event } from "@/lib/types"
import EventCard from "./EventCard"

const event = {
  id: "1",
  title: "Family Night",
  event_date: "2026-04-02",
  event_time: "Every Wednesday",
  description: "Dinner and worship",
  location: "Citychurch Downtown",
  google_maps_url: null,
  apple_maps_url: null,
  registration_url: "/register/family-night",
  image_url: "/images/event-family-night.jpg",
  featured: false,
  active: true,
  created_at: "2026-03-01T10:00:00Z",
} as unknown as Event

test("the event image uses next/image with a sizes value", () => {
  render(<EventCard {...event} />)
  const img = screen.getByAltText("Family Night")
  expect(img.getAttribute("sizes")).toBe(
    "(max-width: 640px) 100vw, (max-width: 980px) 50vw, 333px"
  )
  expect(img.getAttribute("data-nimg")).toBe("fill")
  expect(img.parentElement?.style.position).toBe("relative")
  expect(img.getAttribute("srcset")).toContain("/_next/image")
  expect(img.getAttribute("src")).toContain("/_next/image")
})

test("no image renders when image_url is empty", () => {
  render(<EventCard {...event} image_url={null} />)
  expect(screen.queryByAltText("Family Night")).toBeNull()
})
