export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
