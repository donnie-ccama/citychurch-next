import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { expect, test, vi } from "vitest"
import DtkAdminSubmitButton from "./DtkAdminSubmitButton"

const agent = createAgent()

test("it shows the label and is not pending at rest", () => {
  render(
    <form>
      <DtkAdminSubmitButton label="Approve" pendingLabel="Approving…" />
    </form>
  )
  const button = screen.getByRole("button", { name: "Approve" })
  expect(button.getAttribute("aria-busy")).toBe("false")
  expect(button.getAttribute("aria-disabled")).not.toBe("true")
})

test("it shows pending while the form action runs and blocks a second submit", async () => {
  let finish: () => void = () => {}
  const action = vi.fn(
    () => new Promise<void>((resolve) => { finish = resolve })
  )
  const user = userEvent.setup()
  render(
    <form action={action}>
      <DtkAdminSubmitButton label="Approve" pendingLabel="Approving…" />
    </form>
  )
  await user.click(screen.getByRole("button", { name: "Approve" }))
  const pending = await screen.findByRole("button", { name: "Approving…" })
  expect(pending.getAttribute("aria-busy")).toBe("true")
  expect(pending.getAttribute("aria-disabled")).toBe("true")
  await user.click(pending)
  expect(action).toHaveBeenCalledTimes(1)
  await act(async () => finish())
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Approve" })).toBeTruthy()
  )
})

test("an agent can find the button by its name", () => {
  render(
    <form>
      <DtkAdminSubmitButton label="Approve" pendingLabel="Approving…" />
    </form>
  )
  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  expect(components.map((entry) => entry.label)).toContain("Approve")
})
