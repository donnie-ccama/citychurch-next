import { render, screen } from "@testing-library/react"
import { expect, test, vi } from "vitest"
import Footer from "./Footer"

vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}))

test("footer headings are level 2", () => {
  render(<Footer />)
  expect(screen.queryAllByRole("heading", { level: 4 })).toHaveLength(0)
  const names = screen
    .getAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent)
  expect(names).toEqual(["Navigate", "Connect", "Join Our Email List"])
})

test("the footer has no Perplexity text", () => {
  const { container } = render(<Footer />)
  expect(container.textContent).not.toMatch(/perplexity/i)
})

test("the footer has one Give link and no Donate link", () => {
  render(<Footer />)
  expect(screen.queryAllByRole("link", { name: /donate/i })).toHaveLength(0)
  const give = screen.getAllByRole("link", { name: "Give" })
  expect(give).toHaveLength(1)
  expect(give[0].getAttribute("href")).toBe("/donate")
  expect(give[0].hasAttribute("target")).toBe(false)
})
