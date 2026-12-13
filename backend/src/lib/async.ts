/**
 * Small async helpers, kept here instead of adding three dependencies.
 */

export const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/**
 * Limit how many async tasks run at the same time.
 * `limit(() => fetch(...))` waits for a free slot before starting the task.
 */
export function createLimiter(maxConcurrent: number) {
	let active = 0
	const queue: (() => void)[] = []

	return async function limit<T>(task: () => Promise<T>): Promise<T> {
		if (active >= maxConcurrent) {
			await new Promise<void>(resolve => queue.push(resolve))
		}
		active++
		try {
			return await task()
		} finally {
			active--
			queue.shift()?.()
		}
	}
}

/** Run `worker` on every item with at most `concurrency` items in progress */
export async function mapWithConcurrency<T>(
	items: T[],
	concurrency: number,
	worker: (item: T) => Promise<void>
): Promise<void> {
	let next = 0
	const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
		while (next < items.length) {
			await worker(items[next++])
		}
	})
	await Promise.all(runners)
}

/** Retry a task with exponential backoff (500 ms, 1 s, 2 s...) when `shouldRetry` allows it */
export async function retry<T>(
	task: () => Promise<T>,
	{ attempts = 3, shouldRetry = () => true }: { attempts?: number, shouldRetry?: (error: unknown) => boolean } = {}
): Promise<T> {
	for (let attempt = 1; ; attempt++) {
		try {
			return await task()
		} catch (error) {
			if (attempt >= attempts || !shouldRetry(error)) throw error
			await sleep(500 * 2 ** (attempt - 1))
		}
	}
}
