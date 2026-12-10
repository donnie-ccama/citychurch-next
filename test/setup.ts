import { cleanup } from "@testing-library/react"
import { afterEach } from "vitest"

declare global {
  var __UI_SDK_STRICT__: boolean | undefined
}
globalThis.__UI_SDK_STRICT__ = true

HTMLElement.prototype.showPopover = function () {}
HTMLElement.prototype.hidePopover = function () {}
Element.prototype.getAnimations = () => []
Element.prototype.scrollIntoView = function () {}
Element.prototype.checkVisibility = () => true
Element.prototype.getClientRects = () => [] as unknown as DOMRectList
document.elementFromPoint = () => null
document.elementsFromPoint = () => []
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
document.head.append(
  Object.assign(document.createElement("style"), {
    textContent: "[popover] { display: block !important }",
  })
)

// jsdom's attachInternals lacks several ElementInternals methods.
const attachInternals = HTMLElement.prototype.attachInternals
HTMLElement.prototype.attachInternals = function () {
  const internals = attachInternals.call(this) as unknown as Record<
    string,
    unknown
  >
  internals.setFormValue = () => {}
  internals.setValidity = () => {}
  internals.checkValidity = () => true
  internals.reportValidity = () => true
  internals.states = new Set<string>()
  return internals as unknown as ElementInternals
}

URL.createObjectURL = () => "blob:test"

afterEach(cleanup)
