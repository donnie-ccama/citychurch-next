import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, beforeEach, expect, test, vi } from "vitest"

const cancelAction = vi.hoisted(() => vi.fn())
vi.mock("@/app/admin/christmas/actions", () => ({
  cancelChristmasReservation: cancelAction,
}))

import CancelChristmasReservationButton from "./CancelChristmasReservationButton"

const RESERVATION_ID = "00000000-0000-4000-8000-000000000042"
const FALLBACK = "We could not cancel this reservation. Try again."

let confirmSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true)
})

afterEach(() => {
  confirmSpy.mockRestore()
  cancelAction.mockReset()
})

function renderButton() {
  return render(
    <CancelChristmasReservationButton
      reservationId={RESERVATION_ID}
      contactName="Jane Doe"
    />
  )
}

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /^Cancel/ }))
  return screen.findByRole("alertdialog")
}

test("the button opens a dialog and never calls window.confirm", async () => {
  const user = userEvent.setup()
  renderButton()

  expect(screen.queryByRole("alertdialog")).toBeNull()
  const dialog = await openDialog(user)

  const titleId = dialog.getAttribute("aria-labelledby")!
  const descriptionId = dialog.getAttribute("aria-describedby")!
  expect(document.getElementById(titleId)!.textContent).toBe("Cancel this reservation?")
  expect(document.getElementById(descriptionId)!.textContent).toMatch(/Jane Doe/)
  expect(screen.getByRole("button", { name: "Keep the reservation" })).toBeTruthy()
  expect(screen.getByRole("button", { name: "Cancel reservation" })).toBeTruthy()
  expect(confirmSpy).not.toHaveBeenCalled()
  expect(cancelAction).not.toHaveBeenCalled()
})

test("Keep the reservation closes the dialog and sends no request", async () => {
  const user = userEvent.setup()
  renderButton()
  await openDialog(user)

  await user.click(screen.getByRole("button", { name: "Keep the reservation" }))

  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
  expect(cancelAction).not.toHaveBeenCalled()
  expect(confirmSpy).not.toHaveBeenCalled()
})

test("Escape closes the dialog and sends no request", async () => {
  const user = userEvent.setup()
  renderButton()
  await openDialog(user)

  await user.keyboard("{Escape}")

  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
  expect(cancelAction).not.toHaveBeenCalled()
})

test("Cancel reservation sends the same form data and closes the dialog", async () => {
  const user = userEvent.setup()
  cancelAction.mockResolvedValueOnce({ ok: true })
  renderButton()
  await openDialog(user)

  await user.click(screen.getByRole("button", { name: "Cancel reservation" }))

  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
  expect(cancelAction).toHaveBeenCalledTimes(1)
  const body = cancelAction.mock.calls[0][0] as FormData
  expect(body).toBeInstanceOf(FormData)
  expect(body.get("reservationId")).toBe(RESERVATION_ID)
  expect(confirmSpy).not.toHaveBeenCalled()
})

test("a server error shows in role=alert and keeps the dialog open", async () => {
  const user = userEvent.setup()
  cancelAction.mockRejectedValueOnce(new Error("Unable to cancel this reservation."))
  renderButton()
  const dialog = await openDialog(user)

  const alert = within(dialog).getByRole("alert")
  expect(alert.textContent).toBe("")

  await user.click(screen.getByRole("button", { name: "Cancel reservation" }))

  await waitFor(() => expect(within(dialog).getByRole("alert").textContent).toBe(FALLBACK))
  expect(screen.getByRole("alertdialog")).toBeTruthy()
  expect(cancelAction).toHaveBeenCalledTimes(1)
})

test("an agent must be allowed before it confirms the cancel", async () => {
  let approve = false
  const agent = createAgent({ allow: (step) => !step.confirm || approve })
  cancelAction.mockResolvedValue({ ok: true })
  renderButton()

  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  expect(components.map((entry) => entry.label)).toContain("Cancel Jane Doe’s reservation")

  const open = {
    steps: [{ ref: "Cancel Jane Doe’s reservation", action: "press" }],
  }
  const confirm = {
    steps: [
      { ref: "Cancel this reservation?", action: "press", args: ["Cancel reservation"] },
    ],
  }

  expect((await act(() => agent.act(open))).ok).toBe(true)
  const refused = await act(() => agent.act(confirm))
  expect(refused.ok).toBe(false)
  expect(cancelAction).not.toHaveBeenCalled()

  approve = true
  await act(() => agent.act(open))
  const allowed = await act(() => agent.act(confirm))
  expect(allowed.ok, allowed.error?.message).toBe(true)
  await waitFor(() => expect(cancelAction).toHaveBeenCalledTimes(1))
})

test("a session-ended result shows the session notice and keeps the dialog open", async () => {
  const user = userEvent.setup()
  cancelAction.mockResolvedValueOnce({ ok: false, reason: "session-ended" })
  renderButton()
  const dialog = await openDialog(user)

  await user.click(screen.getByRole("button", { name: "Cancel reservation" }))

  const notice = await within(dialog).findByText(/Your session ended\./)
  expect(notice.closest('[role="alert"]')).toBeTruthy()
  expect(within(dialog).getByRole("link", { name: "Sign in again." }).getAttribute("href")).toBe(
    "/admin/login?redirect=%2Fadmin%2Fchristmas"
  )
  expect(screen.getByRole("alertdialog")).toBeTruthy()
  expect(within(dialog).queryByText(FALLBACK)).toBeNull()
})

test("after a cancel, focus moves to the next Cancel button", async () => {
  const user = userEvent.setup()
  cancelAction.mockResolvedValueOnce({ ok: true })
  render(
    <>
      <h1 id="christmas-admin-heading" tabIndex={-1}>Christmas Banquets</h1>
      <CancelChristmasReservationButton reservationId="r-1" contactName="Jane Doe" />
      <CancelChristmasReservationButton reservationId="r-2" contactName="Sam Lee" />
    </>
  )

  await user.click(screen.getByRole("button", { name: "Cancel Jane Doe’s reservation" }))
  await screen.findByRole("alertdialog")
  await user.click(screen.getByRole("button", { name: "Cancel reservation" }))

  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Cancel Sam Lee’s reservation" })
    )
  )
})

test("after a cancel of the only reservation, focus moves to the page heading", async () => {
  const user = userEvent.setup()
  cancelAction.mockResolvedValueOnce({ ok: true })
  render(
    <>
      <h1 id="christmas-admin-heading" tabIndex={-1}>Christmas Banquets</h1>
      <CancelChristmasReservationButton reservationId="r-1" contactName="Jane Doe" />
    </>
  )

  await user.click(screen.getByRole("button", { name: "Cancel Jane Doe’s reservation" }))
  await screen.findByRole("alertdialog")
  await user.click(screen.getByRole("button", { name: "Cancel reservation" }))

  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Christmas Banquets" }))
  )
})

test("Keep the reservation returns focus to its own Cancel button", async () => {
  const user = userEvent.setup()
  renderButton()
  const trigger = screen.getByRole("button", { name: /^Cancel/ })
  await openDialog(user)

  await user.click(screen.getByRole("button", { name: "Keep the reservation" }))

  await waitFor(() => expect(document.activeElement).toBe(trigger))
})
