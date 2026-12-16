import express from 'express';
import type { Express } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import routes from './routes/auth.routes.js';
import './config/database.js';
import cookieParser from 'cookie-parser';
import { deleteExpiredSessions } from './services/session.service.js';
import folderRoutes from './routes/folder.routes.js';
import mediaRoutes from './routes/media.routes.js';
import { serveImageController } from './controllers/media.controller.js';

dotenv.config();

const app: Express = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.json());
app.use(cookieParser());

// React compiled frontend
const frontendPath = path.resolve(__dirname, '../../frontend/dist');

app.use(express.static(frontendPath));

// API routes
app.use('/api', routes);
app.use('/api/folders', folderRoutes);
app.use('/api/media', mediaRoutes);

app.get('/media/:imageId', serveImageController);
// React fallback
app.get('/{*splat}', (req, res) => {
    res.sendFile(path.join(frontendPath, 'index.html'));
});

const PORT: number = Number(process.env.PORT) || 3000;

deleteExpiredSessions();
app.listen(PORT, () => {
    console.log(`FreeFlowCDN Server is live at Port: ${PORT}`);
});