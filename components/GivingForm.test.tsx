import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { afterEach, beforeEach, expect, test, vi } from "vitest"

// The form reads the key when the module loads, so set it before the import.
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_giving"
})

vi.mock("@stripe/stripe-js", () => ({
  loadStripe: vi.fn(() => Promise.resolve({})),
}))

vi.mock("@stripe/react-stripe-js", () => ({
  EmbeddedCheckoutProvider: ({
    options,
    children,
  }: {
    options: { clientSecret: string }
    children: React.ReactNode
  }) => (
    <div data-testid="checkout-provider" data-client-secret={options.clientSecret}>
      {children}
    </div>
  ),
  EmbeddedCheckout: () => <div data-testid="embedded-checkout" />,
}))

import GivingForm from "./GivingForm"

const agent = createAgent()
const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockReset()
})

function reply(status: number, body: unknown) {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }))
}

function sentBody() {
  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe("/api/donate/checkout")
  expect(init.method).toBe("POST")
  return JSON.parse(init.body)
}

async function liveText(role: "alert" | "status") {
  await waitFor(() => expect(screen.getByRole(role).textContent).not.toBe(""))
  return screen.getByRole(role).textContent
}

function amountInput() {
  return screen.getByRole("textbox", { name: "Amount in dollars" })
}

async function giveCustom(text: string) {
  const user = userEvent.setup()
  render(<GivingForm />)
  if (text) await user.type(amountInput(), text)
  else await user.click(amountInput())
  await user.click(screen.getByRole("button", { name: /^Give/ }))
  return user
}

test("no hand-written radio group is left", () => {
  const { container } = render(<GivingForm />)
  const groups = [...container.querySelectorAll('[role="radiogroup"]')]
  expect(groups).toHaveLength(2)
  for (const group of groups) {
    expect(group.getAttribute("data-slot")).toBe("segmented-control")
  }
  expect(screen.getByRole("radiogroup", { name: "How often" })).toBeTruthy()
  expect(screen.getByRole("radiogroup", { name: "How many children" })).toBeTruthy()
})

test("the default preset posts one child, one time, and opens Stripe checkout", async () => {
  reply(200, { clientSecret: "cs_test_secret" })
  const user = userEvent.setup()
  render(<GivingForm />)
  await user.click(screen.getByRole("button", { name: "Give $25" }))
  await waitFor(() => expect(screen.getByTestId("embedded-checkout")).toBeTruthy())
  expect(sentBody()).toEqual({ frequency: "once", children: 1 })
  expect(screen.getByTestId("checkout-provider").getAttribute("data-client-secret")).toBe(
    "cs_test_secret"
  )
})

test("a preset choice and monthly reach the body as a child count", async () => {
  reply(200, { clientSecret: "cs_test_secret" })
  const user = userEvent.setup()
  render(<GivingForm />)
  await user.click(screen.getByRole("radio", { name: "Every month" }))
  await user.click(screen.getByRole("radio", { name: /Four children/ }))
  await user.click(screen.getByRole("button", { name: "Give $100 a month" }))
  await waitFor(() => expect(fetchMock).toHaveBeenCalled())
  expect(sentBody()).toEqual({ frequency: "monthly", children: 4 })
})

test("a custom amount reaches the body in cents", async () => {
  reply(200, { clientSecret: "cs_test_secret" })
  await giveCustom("42.50")
  await waitFor(() => expect(fetchMock).toHaveBeenCalled())
  expect(sentBody()).toEqual({ frequency: "once", amountCents: 4250 })
})

test("Enter in the amount field sends the typed amount", async () => {
  reply(200, { clientSecret: "cs_test_secret" })
  const user = userEvent.setup()
  render(<GivingForm />)
  await user.type(amountInput(), "75{Enter}")
  await waitFor(() => expect(fetchMock).toHaveBeenCalled())
  expect(sentBody()).toEqual({ frequency: "once", amountCents: 7500 })
})

test("typing an amount selects Another amount, and a preset click selects the preset again", async () => {
  reply(200, { clientSecret: "cs_test_secret" })
  const user = userEvent.setup()
  render(<GivingForm />)
  await user.type(amountInput(), "60")
  expect(screen.getByRole("radio", { name: "Another amount" }).getAttribute("aria-checked")).toBe(
    "true"
  )
  await user.click(screen.getByRole("radio", { name: /Two children/ }))
  await user.click(screen.getByRole("button", { name: "Give $50" }))
  await waitFor(() => expect(fetchMock).toHaveBeenCalled())
  expect(sentBody()).toEqual({ frequency: "once", children: 2 })
})

for (const [name, text] of [
  ["zero", "0"],
  ["below the minimum", "4.99"],
  ["above the maximum", "25001"],
  ["empty", ""],
] as const) {
  test(`an amount that is ${name} sends no request and shows the range`, async () => {
    await giveCustom(text)
    expect(await liveText("alert")).toBe("Enter an amount between $5 and $25,000.")
    expect(fetchMock).not.toHaveBeenCalled()
  })
}

test("a server error shows its text in an alert", async () => {
  reply(502, { error: "We could not start your gift. Try again." })
  const user = userEvent.setup()
  render(<GivingForm />)
  await user.click(screen.getByRole("button", { name: "Give $25" }))
  expect(await liveText("alert")).toBe("We could not start your gift. Try again.")
  expect(screen.queryByTestId("embedded-checkout")).toBeNull()
})

test("a 403 from BotID shows its text", async () => {
  const text = "We could not send your form. Call (806) 371-0089 or email info@citykid.me."
  reply(403, { error: text })
  const user = userEvent.setup()
  render(<GivingForm />)
  await user.click(screen.getByRole("button", { name: "Give $25" }))
  expect(await liveText("alert")).toBe(text)
})

test("a response with no error text shows a fallback with the phone and email", async () => {
  reply(500, {})
  const user = userEvent.setup()
  render(<GivingForm />)
  await user.click(screen.getByRole("button", { name: "Give $25" }))
  const text = await liveText("alert")
  expect(text).toContain("(806) 371-0089")
  expect(text).toContain("info@citykid.me")
})

test("a network failure shows the fallback", async () => {
  fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"))
  const user = userEvent.setup()
  render(<GivingForm />)
  await user.click(screen.getByRole("button", { name: "Give $25" }))
  expect(await liveText("alert")).toContain("(806) 371-0089")
})

test("the alert stays mounted and the next submit replaces its text", async () => {
  const user = userEvent.setup()
  render(<GivingForm />)
  expect(screen.getByRole("alert").textContent).toBe("")
  reply(500, { error: "First failure" })
  await user.click(screen.getByRole("button", { name: "Give $25" }))
  expect(await liveText("alert")).toBe("First failure")
  reply(502, { error: "Second failure" })
  await user.click(screen.getByRole("button", { name: "Give $25" }))
  await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Second failure"))
  await user.type(amountInput(), "2")
  await user.click(screen.getByRole("button", { name: /^Give/ }))
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toBe("Enter an amount between $5 and $25,000.")
  )
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

test("an agent can find and fill every control", async () => {
  render(<GivingForm />)
  const components = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")
  for (const entry of components) {
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  }
  const labels = components.map((entry) => entry.label)
  for (const label of ["How often", "How many children", "Amount in dollars", "Give $25"]) {
    expect(labels, `${label} is missing from the snapshot`).toContain(label)
  }
  const result = await agent.act({
    steps: [
      { ref: "How often", action: "setValue", args: ["monthly"] },
      { ref: "Amount in dollars", action: "setValue", args: [30] },
    ],
  })
  expect(result.ok, result.error?.message).toBe(true)
  expect(screen.getByRole("radio", { name: "Every month" }).getAttribute("aria-checked")).toBe(
    "true"
  )
  expect(screen.getByRole("radio", { name: "Another amount" }).getAttribute("aria-checked")).toBe(
    "true"
  )
  expect(screen.getByRole("button", { name: "Give $30 a month" })).toBeTruthy()
})
