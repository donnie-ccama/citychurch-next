import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { beforeEach, expect, test, vi } from "vitest"
import LoginPage from "./page"

const agent = createAgent()
const signIn = vi.fn()
const replace = vi.fn()
const refresh = vi.fn()
let params = new URLSearchParams()

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh }),
  useSearchParams: () => params,
}))
vi.mock("@/lib/supabase-browser", () => ({
  createSupabaseBrowser: () => ({ auth: { signInWithPassword: signIn } }),
}))

beforeEach(() => {
  signIn.mockReset()
  replace.mockReset()
  refresh.mockReset()
  params = new URLSearchParams()
})

async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Email address"), " admin@example.com ")
  await user.type(screen.getByLabelText("Password"), "secret-pass")
}

test("each field has a name and an autocomplete value", () => {
  render(<LoginPage />)
  expect(screen.getByRole("textbox", { name: "Email address" }).getAttribute("autocomplete")).toBe(
    "email"
  )
  expect(screen.getByLabelText("Password").getAttribute("autocomplete")).toBe("current-password")
  expect(screen.getByRole("button", { name: "Sign In" })).toBeTruthy()
})

test("sign in sends the typed values and goes to the safe return path", async () => {
  params = new URLSearchParams({ redirect: "/admin/blog" })
  signIn.mockResolvedValueOnce({ error: null })
  const user = userEvent.setup()
  render(<LoginPage />)
  await fill(user)
  await user.click(screen.getByRole("button", { name: "Sign In" }))
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin/blog"))
  expect(signIn).toHaveBeenCalledWith({
    email: "admin@example.com",
    password: "secret-pass",
  })
  expect(refresh).toHaveBeenCalled()
})

test("an unsafe redirect goes to /admin", async () => {
  params = new URLSearchParams({ redirect: "//evil.example/admin" })
  signIn.mockResolvedValueOnce({ error: null })
  const user = userEvent.setup()
  render(<LoginPage />)
  await fill(user)
  await user.click(screen.getByRole("button", { name: "Sign In" }))
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin"))
})

test("a sign in error shows in an alert and the button works again", async () => {
  signIn.mockResolvedValueOnce({ error: { message: "Invalid login credentials" } })
  const user = userEvent.setup()
  render(<LoginPage />)
  await fill(user)
  await user.click(screen.getByRole("button", { name: "Sign In" }))
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toBe("Invalid login credentials")
  )
  expect(replace).not.toHaveBeenCalled()
  expect(screen.getByRole("button", { name: "Sign In" }).getAttribute("aria-disabled")).toBeNull()
})

test("the unauthorized query shows its message in the alert", () => {
  params = new URLSearchParams({ error: "unauthorized" })
  render(<LoginPage />)
  expect(screen.getByRole("alert").textContent).toBe(
    "This account does not have admin access."
  )
})

test("the button is busy while the request runs and a second submit sends nothing", async () => {
  let finish: (value: { error: null }) => void = () => {}
  signIn.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
  const user = userEvent.setup()
  render(<LoginPage />)
  await fill(user)
  await user.click(screen.getByRole("button", { name: "Sign In" }))
  const busy = await screen.findByRole("button", { name: "Signing in…" })
  expect(busy.getAttribute("aria-disabled")).toBe("true")
  expect(busy.getAttribute("aria-busy")).toBe("true")
  await user.click(busy)
  await user.type(screen.getByLabelText("Password"), "{Enter}")
  expect(signIn).toHaveBeenCalledTimes(1)
  finish({ error: null })
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin"))
})

test("a thrown sign in error shows a short message and the button works again", async () => {
  signIn.mockRejectedValueOnce(new Error("network down"))
  const user = userEvent.setup()
  render(<LoginPage />)
  await fill(user)
  await user.click(screen.getByRole("button", { name: "Sign In" }))
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toBe("Sign-in failed. Try again.")
  )
  expect(replace).not.toHaveBeenCalled()
  const button = screen.getByRole("button", { name: "Sign In" })
  expect(button.getAttribute("aria-disabled")).toBeNull()
  signIn.mockResolvedValueOnce({ error: null })
  await user.click(button)
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin"))
  expect(signIn).toHaveBeenCalledTimes(2)
})

test("the empty alert is not a grid item of the form", () => {
  const { container } = render(<LoginPage />)
  const alert = screen.getByRole("alert")
  expect(alert.textContent).toBe("")
  expect(alert.closest("form")).toBeNull()
  expect(container.querySelector(".admin-login-card")?.contains(alert)).toBe(true)
})

test("an agent can find and fill every field", async () => {
  render(<LoginPage />)
  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of ["Email address", "Password", "Sign In"]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }
  const result = await agent.act({
    steps: [
      { ref: "Email address", action: "setValue", args: ["admin@example.com"] },
      { ref: "Password", action: "setValue", args: ["secret-pass"] },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect((screen.getByLabelText("Email address") as HTMLInputElement).value).toBe(
    "admin@example.com"
  )
})
