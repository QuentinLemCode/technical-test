import type { ErrorRequestHandler } from 'express'
import { ZodError } from 'zod'

/** An error that is safe to show to the client, with its HTTP status */
export class HttpError extends Error {
	constructor(public readonly status: number, message: string) {
		super(message)
		this.name = 'HttpError'
	}
}

/**
 * Single place where errors become HTTP responses.
 * Express 5 forwards rejected promises from async handlers here.
 */
export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
	// The response already started (e.g. a stream): let Express close the connection
	if (res.headersSent) return next(error)

	if (error instanceof HttpError) {
		res.status(error.status).json({ error: error.message })
		return
	}
	if (error instanceof ZodError) {
		// e.g. "red: Too small: expected array to have >=1 items"
		const message = error.issues.map(issue => [...issue.path, issue.message].join(': ')).join('; ')
		res.status(400).json({ error: message })
		return
	}

	console.error(error)
	res.status(500).json({ error: 'Internal server error' })
}
