import type { IncomingMessage, ServerResponse } from 'http';
import { dispatchApiRoute } from '../server/apiRouter';
import { ApiError } from '../server/firebaseAdmin';

interface VercelNodeRequest extends IncomingMessage {
  body?: any;
  query?: Record<string, unknown>;
}

interface VercelNodeResponse extends ServerResponse {
  status?: (code: number) => VercelNodeResponse;
  json?: (body: unknown) => void;
}

const MAX_BODY_BYTES = 64 * 1024;

async function readJsonBody(req: VercelNodeRequest): Promise<Record<string, any>> {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return req.body ? JSON.parse(req.body) : {};
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_BODY_BYTES) {
      throw new ApiError(413, 'Request body too large.');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function sendJson(res: VercelNodeResponse, statusCode: number, payload: unknown) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.statusCode = statusCode;
  res.end(JSON.stringify(payload));
}

export default async function handler(req: VercelNodeRequest, res: VercelNodeResponse) {
  try {
    const fullUrl = new URL(req.url || '/api', 'http://localhost');
    const query: Record<string, string> = {};
    fullUrl.searchParams.forEach((value, key) => {
      query[key] = value;
    });
    if (req.query) {
      Object.entries(req.query).forEach(([key, val]) => {
        if (typeof val === 'string') query[key] = val;
        else if (Array.isArray(val) && typeof val[0] === 'string') query[key] = val[0];
      });
    }

    const method = (req.method || 'GET').toUpperCase();
    const body = method === 'GET' || method === 'HEAD' ? {} : await readJsonBody(req);

    const result = await dispatchApiRoute({
      method,
      path: fullUrl.pathname,
      query,
      body,
      headers: req.headers,
    });

    sendJson(res, result.status, result.data);
  } catch (err: any) {
    if (err instanceof ApiError) {
      sendJson(res, err.status, { error: err.message });
      return;
    }
    if (err instanceof SyntaxError) {
      sendJson(res, 400, { error: 'Invalid JSON request body.' });
      return;
    }
    console.error('API route error:', err?.message || 'Unknown error');
    sendJson(res, 500, { error: err?.message || 'Internal server error.' });
  }
}
