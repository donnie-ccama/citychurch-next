import { render, screen } from "@testing-library/react"
import { expect, test } from "vitest"
import SectionHeader from "./SectionHeader"

test("renders an h2 by default", () => {
  render(<SectionHeader label="Label" title="Title" />)
  expect(screen.getByRole("heading", { level: 2, name: "Title" })).toBeTruthy()
})

test("renders an h1 when asked", () => {
  render(<SectionHeader as="h1" label="Label" title="Proof of Life" />)
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1)
  expect(screen.queryByRole("heading", { level: 2 })).toBeNull()
})
