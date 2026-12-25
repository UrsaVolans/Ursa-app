// Parts of a secondary screen (calendar, notes, habits). The sky has no landscape; Frosted Light adds
// the light of the window. The page is <section data-sec-page="…"> with SecondarySky,
// [data-slot="sec-head"] and [data-slot="sec-panel"] around SecondaryScroll.
// Look: styles/secondary.css.
import type { ComponentProps } from "react";

export function SecondarySky() {
  return (
    <div data-slot="sec-sky" aria-hidden="true">
      <i data-slot="sec-beam" />
    </div>
  );
}

/** The scrolling content of the panel. */
export function SecondaryScroll(props: ComponentProps<"div">) {
  return (
    <div
      data-slot="sec-scroll"
      // A pull on scrolled content scrolls it back instead of refreshing
      onScroll={(e) =>
        e.currentTarget.toggleAttribute("data-no-ptr", e.currentTarget.scrollTop > 0)
      }
      {...props}
    />
  );
}
