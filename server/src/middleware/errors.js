export function notFound(req, res) {
  res.status(404).json({ error: 'The requested resource was not found.' });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: 'This action has already been completed.' });
  }
  if (error.name === 'ZodError') {
    return res.status(400).json({ error: error.issues[0]?.message || 'Please check the submitted information.' });
  }
  if (error.status && error.status < 500) {
    return res.status(error.status).json({ error: error.message });
  }
  console.error(error);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
}

export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}
