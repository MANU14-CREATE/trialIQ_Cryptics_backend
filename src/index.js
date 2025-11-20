import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import moduleRoutes from './routes/module.routes.js';
import roleRoutes from './routes/role.routes.js';
import organizationRoutes from './routes/organization.routes.js';
import sponsorRoutes from './routes/sponsor.routes.js';
import siteRoutes from './routes/site.routes.js';
import providerRoutes from './routes/provider.routes.js';
import patientRoutes from './routes/patient.routes.js';
import trialRoutes from './routes/trial.routes.js';
import organizationDocumentRoutes from './routes/organization.document.routes.js';
import sponsorDocumentRoutes from './routes/sponsor.document.routes.js';

const app = express();

// Security middleware
app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

// Body parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Serve uploaded files
app.use('/uploads', express.static('uploads'));

// Rate limiting
app.use('/api', apiLimiter);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/modules', moduleRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/organizations', organizationRoutes);
app.use('/api/organizations/:organizationId/documents', organizationDocumentRoutes);
app.use('/api/sponsors', sponsorRoutes);
app.use('/api/sponsors/:sponsorId/documents', sponsorDocumentRoutes);
app.use('/api/sites', siteRoutes);
app.use('/api/providers', providerRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/trials', trialRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      message: 'Route not found',
    },
  });
});

// Global error handler (must be last)
app.use(errorHandler);

// Start server
const PORT = env.PORT;

app.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  console.log(`📦 Environment: ${env.NODE_ENV}`);
  console.log(`🔗 Health check: http://localhost:${PORT}/health`);
});
