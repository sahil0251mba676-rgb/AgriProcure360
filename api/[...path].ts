import type { Request, Response } from 'express';
import { createApp } from '../server.ts';

const app = createApp();

export default function handler(req: Request, res: Response) {
  const url = new URL(req.url, 'http://localhost');
  const originalPath = req.query.__api_path;

  if (typeof originalPath === 'string') {
    url.searchParams.delete('__api_path');
    req.url = `/api/${originalPath}${url.search}`;
  }

  return app(req, res);
}
