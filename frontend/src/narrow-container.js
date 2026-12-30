/**
 * Narrow-container detection for the swap widget mount.
 *
 * The widget's token-select modal lays out for a wide container (fixed-width
 * 200px chain sidebar) unless the viewport matches a media query. Embedding in
 * a narrow sidebar on a desktop viewport therefore leaves an unusable token
 * list. We toggle a class on the mount container whenever the container itself
 * is narrow, and the CSS in ./index.css stacks the modal off that class.
 *
 * CSS container queries would be the natural tool, but `container-type:
 * inline-size` applies layout containment, which makes the container the
 * containing block for fixed-position descendants — that would clip the
 * modal's `position: fixed` backdrop to the widget box. A ResizeObserver
 * avoids the containment side effects entirely.
 */

export const NARROW_BREAKPOINT = 420
export const NARROW_CLASS = 'ssw-narrow'

/**
 * A container counts as narrow when it has a real layout width below the
 * breakpoint. Zero/unknown widths (hidden or pre-layout) are treated as wide so
 * we do not flash the stacked layout before the first measurement.
 */
export function isNarrowWidth(width) {
  return Number.isFinite(width) && width > 0 && width < NARROW_BREAKPOINT
}

/** Toggle the narrow class on an element and report the resulting state. */
export function applyNarrowClass(element, width) {
  if (!element || !element.classList) return false
  const narrow = isNarrowWidth(width)
  element.classList.toggle(NARROW_CLASS, narrow)
  return narrow
}

/**
 * Measure the element now and keep the narrow class in sync on resize.
 * Returns the observer (or null when ResizeObserver is unavailable).
 */
export function observeContainerWidth(element, ResizeObserverImpl) {
  applyNarrowClass(element, element ? element.clientWidth : 0)

  const Impl =
    ResizeObserverImpl ||
    (typeof ResizeObserver !== 'undefined' ? ResizeObserver : null)
  if (!Impl || !element) return null

  const observer = new Impl((entries) => {
    for (const entry of entries) {
      const width =
        entry && entry.contentRect ? entry.contentRect.width : element.clientWidth
      applyNarrowClass(element, width)
    }
  })
  observer.observe(element)
  return observer
}
