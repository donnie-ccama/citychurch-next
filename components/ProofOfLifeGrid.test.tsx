import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { expect, test } from "vitest"
import ProofOfLifeGrid from "./ProofOfLifeGrid"

const agent = createAgent()

const submissions = [
  {
    id: "a",
    photo_url: "/photos/a.jpg",
    description: "Kids at the park",
    created_at: "2026-12-01T18:00:00Z",
  },
  {
    id: "b",
    photo_url: "/photos/b.jpg",
    description: null,
    created_at: "2026-12-02T18:00:00Z",
  },
  {
    id: "c",
    photo_url: "/photos/c.jpg",
    description: "Serving lunch",
    created_at: "2026-12-03T18:00:00Z",
  },
]

function renderGrid() {
  render(<ProofOfLifeGrid initialSubmissions={submissions} />)
  return userEvent.setup()
}

test("Tab reaches each card in order", async () => {
  const user = renderGrid()
  const cards = screen.getAllByRole("button")
  expect(cards).toHaveLength(3)
  for (const card of cards) {
    await user.tab()
    expect(document.activeElement).toBe(card)
  }
})

test("Enter on a card opens a dialog named by the caption", async () => {
  const user = renderGrid()
  await user.tab()
  await user.keyboard("{Enter}")
  const dialog = await screen.findByRole("dialog", { name: "Kids at the park" })
  expect(dialog.querySelector("img")?.getAttribute("src")).toBe("/photos/a.jpg")
  expect(dialog.textContent).toContain("Tuesday, December 1, 2026")
})

test("a photo with no caption opens a dialog named Community photo", async () => {
  const user = renderGrid()
  await user.tab()
  await user.tab()
  await user.keyboard("{Enter}")
  await screen.findByRole("dialog", { name: "Community photo" })
})

test("Escape closes the dialog and focus returns to the card", async () => {
  const user = renderGrid()
  await user.tab()
  await user.tab()
  await user.tab()
  const card = document.activeElement
  await user.keyboard("{Enter}")
  await screen.findByRole("dialog", { name: "Serving lunch" })
  await user.keyboard("{Escape}")
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(card))
})

test("the Close button closes the dialog and focus returns to the card", async () => {
  const user = renderGrid()
  const card = screen.getAllByRole("button")[0]
  await user.click(card)
  await user.click(await screen.findByRole("button", { name: "Close" }))
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(card))
})

test("focus returns to the card even when the click did not focus it", async () => {
  const user = renderGrid()
  const card = screen.getAllByRole("button")[1]
  // Another card has focus first. Safari does not focus a button on a mouse click.
  await user.tab()
  card.addEventListener("mousedown", (e) => e.preventDefault())
  await user.click(card)
  await screen.findByRole("dialog")
  expect(document.activeElement).not.toBe(card)
  await user.keyboard("{Escape}")
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(card))
})

test("a click on the backdrop closes the dialog", async () => {
  const user = renderGrid()
  await user.click(screen.getAllByRole("button")[0])
  await screen.findByRole("dialog")
  const backdrop = document.querySelector(".pol-backdrop") as HTMLElement
  await user.click(backdrop)
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
})

test("it shows the empty message when there are no photos", () => {
  render(<ProofOfLifeGrid initialSubmissions={[]} />)
  expect(screen.getByText(/No photos yet/)).toBeTruthy()
})

test("an agent can find and use every control", async () => {
  const user = renderGrid()
  await user.click(screen.getAllByRole("button")[0])
  await screen.findByRole("dialog")
  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(
      entry.label,
      `${entry.component} ${entry.ref} has no name`
    ).toBeTruthy()
  }
  expect(components.map((entry) => entry.label)).toContain("Kids at the park")
  const result = await agent.act({
    steps: [{ ref: "Kids at the park", action: "close" }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
})
