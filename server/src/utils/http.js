import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
export const badRequest = (m, d) => new HttpError(400, m, d);
export const notFound = (m = 'Not found') => new HttpError(404, m);
export const forbidden = (m = 'Forbidden') => new HttpError(403, m);

/** Validate req[part] with a zod schema and replace it with the parsed value. */
export const validate = (schema, part = 'body') => (req, _res, next) => {
  const r = schema.safeParse(req[part] ?? {});
  if (!r.success) {
    return next(new HttpError(422, 'Validation failed', r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))));
  }
  if (part === 'query') req.validQuery = r.data;
  else req[part] = r.data;
  next();
};

export const idParam = (req, name = 'id') => {
  const v = Number(req.params[name]);
  if (!Number.isInteger(v) || v <= 0) throw badRequest(`Invalid ${name}`);
  return v;
};

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(422).json({ error: 'Validation failed', details: err.issues });
  }
  if (err?.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'File is too large' });
  if (err?.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'A record with the same unique value already exists' });
  if (err?.code === 'ECONNREFUSED' || err?.code === 'ER_ACCESS_DENIED_ERROR' || err?.code === 'ER_BAD_DB_ERROR') {
    console.error('[db]', err.message);
    return res.status(503).json({ error: 'Database unavailable. Check MySQL settings in server/.env and run npm run setup.' });
  }
  if (err?.code === 'ER_NO_SUCH_TABLE' || err?.code === 'ER_BAD_FIELD_ERROR') {
    // code is newer than the database: a migration has not been run yet
    console.error('[db]', err.message, '\n[db] Run:  npm run migrate');
    return res.status(500).json({ error: `The database is not up to date (${err.sqlMessage || err.message}). Stop the server (Ctrl+C), run  npm run migrate  in the server folder, then  npm run dev  again.` });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  // messages we created on purpose (HttpError) are safe to show; unexpected crashes stay generic
  const message = err instanceof HttpError || status < 500 ? err.message : 'Internal server error (see the server terminal for details)';
  res.status(status).json({ error: message, ...(err.details ? { details: err.details } : {}) });
}
