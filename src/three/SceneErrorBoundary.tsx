import { Component, type ReactNode } from 'react'

interface SceneErrorBoundaryProps {
  children: ReactNode
  /** Called once with the error, so the parent can switch the 3D layer off */
  onError: (error: Error) => void
}

interface SceneErrorBoundaryState {
  hasError: boolean
}

/**
 * Keeps a failure in the 3D layer from taking the whole page down. React unmounts the entire app
 * when an error is not caught, and a missing chunk (offline, or a stale file after a deploy) or a
 * renderer that cannot start is exactly the kind of error that should only cost the 3D extra.
 * Error boundaries can only be class components.
 */
export default class SceneErrorBoundary extends Component<
  SceneErrorBoundaryProps,
  SceneErrorBoundaryState
> {
  state: SceneErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): SceneErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error): void {
    this.props.onError(error)
  }

  render(): ReactNode {
    return this.state.hasError ? null : this.props.children
  }
}
