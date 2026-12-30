import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import {
  NARROW_BREAKPOINT,
  NARROW_CLASS,
  isNarrowWidth,
  applyNarrowClass,
  observeContainerWidth,
} from '../src/narrow-container.js'

/** Minimal element double with classList semantics. */
function fakeElement(clientWidth) {
  const set = new Set()
  return {
    clientWidth,
    classList: {
      toggle: (name, force) => {
        if (force) set.add(name)
        else set.delete(name)
      },
      contains: (name) => set.has(name),
    },
  }
}

/** ResizeObserver double that records observations and can fire callbacks. */
function fakeResizeObserver() {
  const instances = []
  function RO(callback) {
    instances.push({ callback, observed: [] })
    this.observe = (el) => instances[instances.length - 1].observed.push(el)
  }
  return { RO, instances }
}

describe('isNarrowWidth', () => {
  it('treats widths below the breakpoint as narrow', () => {
    assert.equal(isNarrowWidth(1), true)
    assert.equal(isNarrowWidth(280), true)
    assert.equal(isNarrowWidth(NARROW_BREAKPOINT - 1), true)
  })

  it('treats the breakpoint and wider as wide', () => {
    assert.equal(isNarrowWidth(NARROW_BREAKPOINT), false)
    assert.equal(isNarrowWidth(421), false)
    assert.equal(isNarrowWidth(1300), false)
  })

  it('ignores unknown or pre-layout widths', () => {
    assert.equal(isNarrowWidth(0), false)
    assert.equal(isNarrowWidth(-10), false)
    assert.equal(isNarrowWidth(Number.NaN), false)
    assert.equal(isNarrowWidth(Infinity), false)
  })
})

describe('applyNarrowClass', () => {
  it('adds the class for a narrow width and removes it for a wide one', () => {
    const el = fakeElement(280)
    assert.equal(applyNarrowClass(el, 280), true)
    assert.equal(el.classList.contains(NARROW_CLASS), true)

    assert.equal(applyNarrowClass(el, 800), false)
    assert.equal(el.classList.contains(NARROW_CLASS), false)
  })

  it('removes the class once the container becomes hidden', () => {
    const el = fakeElement(280)
    applyNarrowClass(el, 280)
    assert.equal(applyNarrowClass(el, 0), false)
    assert.equal(el.classList.contains(NARROW_CLASS), false)
  })

  it('is a no-op without an element', () => {
    assert.equal(applyNarrowClass(null, 100), false)
  })
})

describe('observeContainerWidth', () => {
  it('sets the initial class from the current width', () => {
    const { RO } = fakeResizeObserver()
    const narrow = fakeElement(280)
    const wide = fakeElement(600)

    observeContainerWidth(narrow, RO)
    observeContainerWidth(wide, RO)

    assert.equal(narrow.classList.contains(NARROW_CLASS), true)
    assert.equal(wide.classList.contains(NARROW_CLASS), false)
  })

  it('updates the class when the observed size changes', () => {
    const { RO, instances } = fakeResizeObserver()
    const el = fakeElement(600)

    observeContainerWidth(el, RO)
    assert.equal(el.classList.contains(NARROW_CLASS), false)
    assert.equal(instances[0].observed.length, 1)

    instances[0].callback([{ contentRect: { width: 300 } }])
    assert.equal(el.classList.contains(NARROW_CLASS), true)

    instances[0].callback([{ contentRect: { width: 700 } }])
    assert.equal(el.classList.contains(NARROW_CLASS), false)
  })

  it('falls back to clientWidth when the entry has no contentRect', () => {
    const { RO, instances } = fakeResizeObserver()
    const el = fakeElement(320)

    observeContainerWidth(el, RO)
    instances[0].callback([{}])
    assert.equal(el.classList.contains(NARROW_CLASS), true)
  })

  it('returns null without an observer implementation', () => {
    const el = fakeElement(280)
    assert.equal(observeContainerWidth(el, null), null)
  })
})
