import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { beforeEach, expect, test, vi } from "vitest"
import DtkLoginForm from "./DtkLoginForm"

const agent = createAgent()
const signIn = vi.fn()
const resetPassword = vi.fn()
const replace = vi.fn()
const refresh = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh }),
}))
vi.mock("@/lib/supabase-browser", () => ({
  createSupabaseBrowser: () => ({
    auth: {
      signInWithPassword: signIn,
      resetPasswordForEmail: resetPassword,
    },
  }),
}))
vi.mock("@/components/DtkLanguageSwitch", () => ({ default: () => null }))

beforeEach(() => {
  signIn.mockReset()
  resetPassword.mockReset()
  replace.mockReset()
  refresh.mockReset()
})

async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Email"), " jane@example.com ")
  await user.type(screen.getByLabelText("Password"), "secret-pass")
}

test("the fields have autocomplete values", () => {
  render(<DtkLoginForm lang="en" />)
  expect(screen.getByLabelText("Email").getAttribute("autocomplete")).toBe("email")
  expect(screen.getByLabelText("Password").getAttribute("autocomplete")).toBe(
    "current-password"
  )
})

test("the password toggle has a name and shows the password", async () => {
  const user = userEvent.setup()
  render(<DtkLoginForm lang="en" />)
  const toggle = screen.getByRole("button", { name: "Show password" })
  const input = screen.getByLabelText("Password") as HTMLInputElement
  expect(input.type).toBe("password")
  await user.click(toggle)
  expect(input.type).toBe("text")
})

test("the Spanish toggle has a Spanish name", () => {
  render(<DtkLoginForm lang="es" />)
  expect(screen.getByRole("button", { name: "Mostrar contraseña" })).toBeTruthy()
})

test("sign in sends the trimmed email and goes to the kit", async () => {
  signIn.mockResolvedValueOnce({ error: null })
  const user = userEvent.setup()
  render(<DtkLoginForm lang="en" />)
  await fill(user)
  await user.click(screen.getByRole("button", { name: "Log in" }))
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/discipleship"))
  expect(signIn).toHaveBeenCalledWith({
    email: "jane@example.com",
    password: "secret-pass",
  })
  expect(refresh).toHaveBeenCalled()
})

test("a sign in error shows in an alert and stays", async () => {
  signIn.mockResolvedValueOnce({
    error: { code: "invalid_credentials", message: "Invalid login credentials" },
  })
  const user = userEvent.setup()
  render(<DtkLoginForm lang="en" />)
  await fill(user)
  await user.click(screen.getByRole("button", { name: "Log in" }))
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toBe("Invalid login credentials")
  )
  expect(replace).not.toHaveBeenCalled()
})

test("a Spanish bad password shows the Spanish text", async () => {
  signIn.mockResolvedValueOnce({
    error: { code: "invalid_credentials", message: "Invalid login credentials" },
  })
  const user = userEvent.setup()
  render(<DtkLoginForm lang="es" />)
  await user.type(screen.getByLabelText("Correo electrónico"), "a@b.co")
  await user.type(screen.getByLabelText("Contraseña"), "x")
  await user.click(screen.getByRole("button", { name: "Iniciar sesión" }))
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain("no son correctos")
  )
})

test("forgot password without an email asks for one and sends nothing", async () => {
  const user = userEvent.setup()
  render(<DtkLoginForm lang="en" />)
  await user.click(screen.getByRole("button", { name: "Forgot password?" }))
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain("Enter your email")
  )
  expect(resetPassword).not.toHaveBeenCalled()
})

test("forgot password sends the reset email and shows a status", async () => {
  resetPassword.mockResolvedValueOnce({ error: null })
  const user = userEvent.setup()
  render(<DtkLoginForm lang="en" />)
  await user.type(screen.getByLabelText("Email"), "jane@example.com")
  await user.click(screen.getByRole("button", { name: "Forgot password?" }))
  await waitFor(() =>
    expect(screen.getByRole("status").textContent).toContain("Check your email")
  )
  expect(resetPassword).toHaveBeenCalledWith("jane@example.com", {
    redirectTo: `${window.location.origin}/discipleship/set-password`,
  })
})

test("an empty submit shows a field error and sends nothing", async () => {
  const user = userEvent.setup()
  render(<DtkLoginForm lang="en" />)
  await user.click(screen.getByRole("button", { name: "Log in" }))
  expect(signIn).not.toHaveBeenCalled()
  await waitFor(() =>
    expect(screen.getAllByText("Please enter a valid email address.")).toHaveLength(1)
  )
})

test("an agent can find and fill every field", async () => {
  render(<DtkLoginForm lang="en" />)
  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of ["Email", "Password", "Log in"]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }
  const result = await agent.act({
    steps: [
      { ref: "Email", action: "setValue", args: ["jane@example.com"] },
      { ref: "Password", action: "setValue", args: ["secret-pass"] },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("jane@example.com")
})
