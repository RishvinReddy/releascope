import { app } from './app.js';
import { config } from './config.js';
import { initDatabase, closeDatabase } from './database/database.js';
import { runMigrations } from './database/migrations.js';
import { repositoryMonitorService } from './services/monitoring/repository.monitor.service.js';
import { aiQueueService } from './modules/ai/ai-queue.service.js';

// Initialize SQLite database and run pending migrations
try {
  const db = initDatabase();
  const appliedCount = runMigrations(db);
  console.log(`[DeployPulse Backend] SQLite database initialized. Applied ${appliedCount} migration(s).`);

  // Recover any pending or interrupted AI analysis queue jobs from SQLite
  if (config.aiAnalysisEnabled) {
    const recovery = aiQueueService.recoverQueue();
    if (recovery.recoveredRunning > 0 || recovery.queuedPending > 0) {
      console.log(`[DeployPulse Backend] AI Queue recovered: ${recovery.recoveredRunning} crashed job(s) reset, ${recovery.queuedPending} pending job(s) re-queued.`);
    }
  }
} catch (err) {
  console.error('[Releascope Backend] Failed to initialize SQLite database:', err);
  process.exit(1);
}

const server = app.listen(config.port, () => {
  console.log(`[DeployPulse Backend] Server running on port ${config.port} (${config.nodeEnv})`);
  console.log(`[DeployPulse Backend] Health check ready at http://localhost:${config.port}/api/health`);

  // Start continuous repository monitoring if GitHub token is configured
  if (config.githubToken) {
    repositoryMonitorService.start();
  } else {
    console.log('[DeployPulse Backend] GITHUB_TOKEN not configured. Continuous monitoring idle.');
  }
});

// Graceful shutdown handling
function shutdown(signal: string) {
  console.log(`[DeployPulse Backend] Received ${signal}. Initiating graceful shutdown...`);
  repositoryMonitorService.stop();
  closeDatabase();
  server.close(() => {
    console.log('[DeployPulse Backend] Server closed successfully.');
    process.exit(0);
  });

  // Force close after 10 seconds if still pending
  setTimeout(() => {
    console.error('[DeployPulse Backend] Graceful shutdown timed out. Forcing process exit.');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

