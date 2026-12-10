"use client"

import { useEffect } from "react"
import Link from "next/link"
import { Button } from "@ui-sdk/react/button"

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <section className="status-page">
      <p className="status-page-code">Error</p>
      <h1 className="status-page-title">Something went wrong</h1>
      <p className="status-page-copy">
        The page did not load. Try again. If the problem stays, go to the home
        page.
      </p>
      <div className="status-page-actions">
        <Button
          className="pill-button pill-button-accent status-page-button"
          onClick={() => retry()}
        >
          Try again
        </Button>
        <Link href="/" className="pill-button pill-button-quiet">
          Go home
        </Link>
      </div>
    </section>
  )
}
