import express from 'express';
import config from './config';
import corsMiddleware from './middleware/cors';
import { errorHandler, notFoundHandler } from './middleware/error';

import organisationsRouter from './routes/organisations';
import projectsRouter from './routes/projects';
import environmentsRouter from './routes/environments';
import featuresRouter from './routes/features';
import featureStatesRouter from './routes/featureStates';
import flagsRouter from './routes/flags';
import auditRouter from './routes/audit';
import compareRouter from './routes/compare';
import healthRouter from './routes/health';

const app = express();

app.use(corsMiddleware);
app.use(express.json());

app.use('/api/organisations', organisationsRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/environments', environmentsRouter);
app.use('/api/features', featuresRouter);
app.use('/api/feature-states', featureStatesRouter);
app.use('/api/flags', flagsRouter);
app.use('/api/audit-logs', auditRouter);
app.use('/api/compare', compareRouter);
app.use('/api/health', healthRouter);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`FlagLens backend server running on port ${config.port}`);
  console.log(`Flagsmith API URL: ${config.flagsmithApiUrl}`);
  console.log(`Health check: http://localhost:${config.port}/api/health`);
});

export default app;
