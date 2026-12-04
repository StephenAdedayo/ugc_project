import './lib/instrument.js'
import "dotenv/config";
import express, { Request, Response } from 'express';
import cors from "cors";
import { clerkMiddleware } from '@clerk/express'
import { clerkWebhooks } from "./controllers/clerk.js";
import userRouter from './routes/userRoutes.js';
import projectRouter from './routes/projectRoutes.js';


const app = express();

// Middleware
app.use(cors())
app.post('/api/clerk', express.raw({ type: 'application/json' }), clerkWebhooks)

app.use(express.json());
app.use(clerkMiddleware())

const PORT = process.env.PORT || 5000;

app.get('/', (req: Request, res: Response) => {
    res.send('Server is Live!');
});

app.get("/debug-sentry", function mainHandler(req, res) {
  throw new Error("My first Sentry error!");
});

app.use("/api/user", userRouter)
app.use("/api/project", projectRouter)

app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
});