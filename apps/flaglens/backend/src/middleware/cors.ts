import cors from 'cors';
import { RequestHandler } from 'express';

const corsMiddleware: RequestHandler = cors({
  origin: '*',
  methods: ['GET', 'PUT', 'POST', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Environment-Key'],
});

export default corsMiddleware;
