import { render, screen } from "@testing-library/react"
import { expect, test } from "vitest"

import NotFound, { metadata } from "./not-found"

test("exports a title", () => {
  expect(metadata.title).toBe("Page not found")
})

test("has one h1 and links to Visit, Events and Give", () => {
  render(<NotFound />)
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1)
  const href = (name: string) =>
    screen.getByRole("link", { name }).getAttribute("href")
  expect(href("Plan a visit")).toBe("/visit")
  expect(href("See events")).toBe("/events")
  expect(href("Give")).toBe("/donate")
})
