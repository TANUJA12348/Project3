export function notFoundHandler(_req, res) {
  return res.status(404).json({ error: 'Requested resource was not found.' });
}

export function errorHandler(err, _req, res, _next) {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Uploaded image exceeds the 3 MB size limit.' });
  }

  if (err && err.status && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.message || 'Invalid request.' });
  }

  if (err && err.name === 'ValidationError') {
    return res.status(400).json({ error: 'Submitted data failed validation checks.' });
  }

  if (err && err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid resource identifier format.' });
  }

  return res.status(500).json({ error: 'An unexpected server error occurred. Please try again later.' });
}
