import type { Response } from 'express'

/**
 * Helpers to forward an LLM answer to the browser as it is written (chunked text/plain).
 */

/** Aborted when the browser goes away, to stop paying for tokens nobody will read */
export function abortOnClose(res: Response): AbortController {
	const controller = new AbortController()
	res.on('close', () => controller.abort())
	return controller
}

export async function writeTextStream(res: Response, stream: AsyncIterable<string>, signal: AbortSignal): Promise<void> {
	res.set({
		'Content-Type': 'text/plain; charset=utf-8',
		'Cache-Control': 'no-cache',
		'X-Accel-Buffering': 'no' // ask proxies (nginx) not to buffer the stream
	})
	try {
		for await (const chunk of stream) res.write(chunk)
	} catch (error) {
		if (signal.aborted) return
		// The headers are already sent, so the error can only be reported in the text
		console.error('[stream] interrupted', error)
		res.write('\n\n[The answer was interrupted]')
	}
	res.end()
}
