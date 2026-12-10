import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Page not found",
}

export default function NotFound() {
  return (
    <section className="status-page">
      <p className="status-page-code">Error 404</p>
      <h1 className="status-page-title">We cannot find this page</h1>
      <p className="status-page-copy">
        The link can be old or the address can have a mistake. Use one of these
        pages to continue.
      </p>
      <div className="status-page-actions">
        <Link href="/visit" className="pill-button pill-button-accent">
          Plan a visit
        </Link>
        <Link href="/events" className="pill-button pill-button-quiet">
          See events
        </Link>
        <Link href="/donate" className="pill-button pill-button-quiet">
          Give
        </Link>
      </div>
    </section>
  )
}
