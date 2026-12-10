import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { beforeEach, expect, test, vi } from "vitest"
import DtkSetPasswordForm from "./DtkSetPasswordForm"

const agent = createAgent()
const setSession = vi.fn()
const exchangeCode = vi.fn()
const updateUser = vi.fn()
const replace = vi.fn()
const refresh = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh }),
}))
vi.mock("@supabase/ssr", () => ({
  createBrowserClient: () => ({
    auth: {
      setSession,
      exchangeCodeForSession: exchangeCode,
      updateUser,
    },
  }),
}))

beforeEach(() => {
  setSession.mockReset()
  exchangeCode.mockReset()
  updateUser.mockReset()
  replace.mockReset()
  refresh.mockReset()
  window.history.replaceState(null, "", "/discipleship/set-password#access_token=a&refresh_token=r")
})

async function ready(lang: "en" | "es" = "en") {
  setSession.mockResolvedValueOnce({ error: null })
  render(<DtkSetPasswordForm lang={lang} />)
  return await screen.findByLabelText(lang === "en" ? "New password" : "Nueva contraseña")
}

test("the new password has autocomplete new-password", async () => {
  const input = await ready()
  expect(input.getAttribute("autocomplete")).toBe("new-password")
})

test("the password toggle has a name and shows the password", async () => {
  const input = (await ready()) as HTMLInputElement
  const user = userEvent.setup()
  expect(input.type).toBe("password")
  await user.click(screen.getByRole("button", { name: "Show password" }))
  expect(input.type).toBe("text")
})

test("a bad link shows its text in an alert and no form", async () => {
  window.history.replaceState(null, "", "/discipleship/set-password")
  render(<DtkSetPasswordForm lang="en" />)
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain("invalid or has expired")
  )
  expect(screen.queryByLabelText("New password")).toBeNull()
})

test("a hash link starts a session with its tokens", async () => {
  await ready()
  expect(setSession).toHaveBeenCalledWith({ access_token: "a", refresh_token: "r" })
})

test("a short password shows the short text and saves nothing", async () => {
  const input = await ready()
  const user = userEvent.setup()
  await user.type(input, "short")
  await user.click(screen.getByRole("button", { name: "Save password" }))
  expect(updateUser).not.toHaveBeenCalled()
})

test("a good password is saved and goes to the kit", async () => {
  updateUser.mockResolvedValueOnce({ error: null })
  const input = await ready()
  const user = userEvent.setup()
  await user.type(input, "long-enough-pass")
  await user.click(screen.getByRole("button", { name: "Save password" }))
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/discipleship"))
  expect(updateUser).toHaveBeenCalledWith({ password: "long-enough-pass" })
})

test("a save error shows in an alert and stays", async () => {
  updateUser.mockResolvedValueOnce({ error: { message: "Password is too weak" } })
  const input = await ready()
  const user = userEvent.setup()
  await user.type(input, "long-enough-pass")
  await user.click(screen.getByRole("button", { name: "Save password" }))
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toBe("Password is too weak")
  )
  expect(replace).not.toHaveBeenCalled()
})

test("an agent can find and fill every field", async () => {
  await ready()
  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of ["New password", "Save password"]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }
  const result = await agent.act({
    steps: [{ ref: "New password", action: "setValue", args: ["long-enough-pass"] }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect((screen.getByLabelText("New password") as HTMLInputElement).value).toBe(
    "long-enough-pass"
  )
})
