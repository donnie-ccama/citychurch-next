import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, test } from "vitest"
import SkipLink from "./SkipLink"

test("the first Tab focuses the skip link and it points to #main", async () => {
  render(
    <>
      <SkipLink />
      <button>Other</button>
    </>
  )
  await userEvent.tab()
  const link = screen.getByRole("link", { name: "Skip to content" })
  expect(document.activeElement).toBe(link)
  expect(link.getAttribute("href")).toBe("#main")
})
