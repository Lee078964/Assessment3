import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import bodyParser from 'body-parser';
import { myConfig } from './config/runtimeConfig.js';

import authRoutes from './routes/auth.js';
import videoRoutes from './routes/videos.js';
import { checkAuth } from "./middleware/auth.js";

const app = express();
app.use(cors());
app.use(morgan('dev'));
app.use(bodyParser.json({ limit: '2mb' }));

app.get('/status', (req, res) => res.json({ status: 'The Server is running perfectly!' }));
app.get("/secure", checkAuth, (req, res) => res.json({ message: "One of my secured route", user: req.userData }));
app.get("/admin/dashboard", checkAuth, (req, res) => res.json({ message: "Admin dashboard", user: req.userData }));

app.use('/auth', authRoutes);
app.use('/videos', videoRoutes);
app.use('/media', videoRoutes); // legacy alias for your tester

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(err.statusCode || 500).json({ error: err.message || 'Server error' });
});

const port = process.env.PORT || 3000;
app.listen(port, '0.0.0.0', () => {
  console.log(`ElieVid-Converter running on port ${port}`);
  console.log(`[config] region: ${myConfig.region}`);
  console.log(`[config] appBaseUrl: ${myConfig.appBaseUrl}`);
  console.log(`[config] s3Bucket: ${myConfig.s3Bucket}`);
  console.log(`[config] ddbTable: ${myConfig.ddbTable}`);
  console.log(`[config] userPoolId present: ${!!myConfig.userPoolId}`);
  console.log(`[config] clientId present: ${!!myConfig.clientId}`);
  console.log(`[config] clientSecret present: ${!!myConfig.clientSecret}`);
});
