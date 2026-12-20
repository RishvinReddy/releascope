import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../../middleware/errorHandler.js';
import { modelInventoryService } from './model-inventory.service.js';
import { modelCatalogService } from './model-catalog.service.js';
import { modelInstallService } from './model-install.service.js';
import { modelPlaygroundService } from './model-playground.service.js';
import { hardwareDetectionService } from './hardware-detection.service.js';
import { modelCapabilitiesService } from './model-capabilities.service.js';
import type {
  ModelCategory,
  ModelCapability,
  ReleascopeAiCapabilityKey
} from './ollama-management.types.js';

const PullModelSchema = z.object({
  model: z.string().min(1).max(120)
});

const TestModelSchema = z.object({
  prompt: z.string().min(1).max(8000),
  formatJson: z.boolean().optional(),
  temperature: z.number().min(0).max(2).optional(),
  numPredict: z.number().int().min(16).max(4096).optional()
});

const CompareModelsSchema = z.object({
  models: z.array(z.string().min(1)).min(2).max(4),
  prompt: z.string().min(1).max(8000),
  formatJson: z.boolean().optional()
});

const DeleteConfirmSchema = z.object({
  confirm: z.literal(true)
});

const AssignCapabilitySchema = z.object({
  capability: z.enum([
    'aiCommandCenter',
    'incidentIntelligence',
    'changeRisk',
    'releaseReadiness',
    'releaseNotes',
    'repositoryQa',
    'visionAnalysis',
    'embedding'
  ]),
  model: z.string().min(1).max(120)
});

const HardwareOverrideSchema = z.object({
  reset: z.boolean().optional(),
  totalRamGb: z.number().min(1).max(2048).optional(),
  vramGb: z.number().min(0).max(1024).optional(),
  diskFreeGb: z.number().min(1).max(100000).optional(),
  gpuName: z.string().max(120).optional()
});

export function createOllamaManagementRouter(): Router {
  const router = Router();

  router.get('/local-ai/runtime', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const overview = await modelInventoryService.getRuntimeOverview(modelInstallService.getActiveCount());
      res.json(overview);
    } catch (err) {
      next(err);
    }
  });

  router.get('/local-ai/hardware', (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(hardwareDetectionService.detectHardware());
    } catch (err) {
      next(err);
    }
  });

  router.post('/local-ai/hardware', (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = HardwareOverrideSchema.safeParse(req.body);
      if (!parsed.success) {
        return next(new AppError('Invalid hardware override parameters.', 400, 'INVALID_HARDWARE_OVERRIDE', parsed.error.issues));
      }
      if (parsed.data.reset) {
        hardwareDetectionService.setManualOverride(null);
      } else {
        const gb = 1024 * 1024 * 1024;
        hardwareDetectionService.setManualOverride({
          totalRamBytes: parsed.data.totalRamGb ? Math.round(parsed.data.totalRamGb * gb) : undefined,
          vramBytes: parsed.data.vramGb !== undefined ? Math.round(parsed.data.vramGb * gb) : undefined,
          diskFreeBytes: parsed.data.diskFreeGb ? Math.round(parsed.data.diskFreeGb * gb) : undefined,
          gpuName: parsed.data.gpuName
        });
      }
      res.json(hardwareDetectionService.detectHardware());
    } catch (err) {
      next(err);
    }
  });

  router.get('/local-ai/catalog', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const search = req.query.search ? String(req.query.search) : undefined;
      const category = req.query.category ? (String(req.query.category) as ModelCategory | 'all') : 'all';
      const capability = req.query.capability ? (String(req.query.capability) as ModelCapability | 'all') : 'all';
      const installedFilter = req.query.installedFilter
        ? (String(req.query.installedFilter) as 'all' | 'installed' | 'not_installed')
        : 'all';
      const suitabilityFilter = req.query.suitabilityFilter
        ? (String(req.query.suitabilityFilter) as 'all' | 'suitable' | 'constrained')
        : 'all';
      const sortBy = req.query.sortBy ? (String(req.query.sortBy) as 'name' | 'size' | 'suitability') : undefined;
      const page = req.query.page ? parseInt(String(req.query.page), 10) : 1;
      const perPage = req.query.perPage ? parseInt(String(req.query.perPage), 10) : 200;
      const refresh = req.query.refresh === 'true' || req.query.refresh === '1';

      let installedTags: string[] = [];
      try {
        const installed = await modelInventoryService.listInstalledModels();
        installedTags = installed.map((m) => m.name);
      } catch {
        installedTags = [];
      }

      const catalog = await modelCatalogService.getCatalog({
        search,
        category,
        capability,
        installedFilter,
        suitabilityFilter,
        sortBy,
        page,
        perPage,
        refresh,
        installedTags
      });
      res.json(catalog);
    } catch (err) {
      next(err);
    }
  });

  router.post('/local-ai/models/resolve', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = PullModelSchema.safeParse(req.body);
      if (!parsed.success) {
        return next(new AppError('Model identifier is required.', 400, 'INVALID_MODEL_NAME', parsed.error.issues));
      }

      let installedTags: string[] = [];
      try {
        const installed = await modelInventoryService.listInstalledModels();
        installedTags = installed.map((m) => m.name);
      } catch {
        installedTags = [];
      }

      try {
        const resolved = await modelCatalogService.resolveIdentifier(parsed.data.model, installedTags);
        res.json(resolved);
      } catch (err: unknown) {
        return next(
          new AppError(
            err instanceof Error ? err.message : 'Invalid Ollama model identifier.',
            400,
            'INVALID_MODEL_NAME'
          )
        );
      }
    } catch (err) {
      next(err);
    }
  });

  router.get('/local-ai/models', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const models = await modelInventoryService.listInstalledModels();
      res.json({ models });
    } catch (err) {
      next(err);
    }
  });

  router.get('/local-ai/models/running', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const models = await modelInventoryService.listRunningModels();
      res.json({ models });
    } catch (err) {
      next(err);
    }
  });

  router.post('/local-ai/models/pull', (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = PullModelSchema.safeParse(req.body);
      if (!parsed.success) {
        return next(new AppError('Model name is required.', 400, 'INVALID_MODEL_NAME', parsed.error.issues));
      }
      const job = modelInstallService.startDownload(parsed.data.model);
      res.status(202).json({ job });
    } catch (err) {
      next(err);
    }
  });

  router.get('/local-ai/downloads', (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.json({ downloads: modelInstallService.listDownloads() });
    } catch (err) {
      next(err);
    }
  });

  router.get('/local-ai/downloads/:id', (req: Request, res: Response, next: NextFunction) => {
    try {
      const job = modelInstallService.getDownload(req.params.id);
      if (!job) {
        return next(new AppError(`Download '${req.params.id}' not found.`, 404, 'DOWNLOAD_NOT_FOUND'));
      }
      res.json({ job });
    } catch (err) {
      next(err);
    }
  });

  router.post('/local-ai/downloads/:id/cancel', (req: Request, res: Response, next: NextFunction) => {
    try {
      const job = modelInstallService.cancelDownload(req.params.id);
      res.json({ job });
    } catch (err) {
      next(err);
    }
  });

  router.post('/local-ai/downloads/:id/retry', (req: Request, res: Response, next: NextFunction) => {
    try {
      const job = modelInstallService.retryDownload(req.params.id);
      res.status(202).json({ job });
    } catch (err) {
      next(err);
    }
  });

  router.get('/local-ai/models/:name', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const name = decodeURIComponent(req.params.name);
      const safeName = modelInventoryService.validateModelName(name);
      const details = await modelInventoryService.showModel(safeName);
      if (!details) {
        return next(new AppError(`Model '${safeName}' metadata unavailable or not installed.`, 404, 'MODEL_NOT_FOUND'));
      }
      res.json({ model: safeName, details });
    } catch (err) {
      next(err);
    }
  });

  router.post('/local-ai/models/:name/activate', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const name = decodeURIComponent(req.params.name);
      const result = await modelCapabilitiesService.activateDefaultModel(name);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/local-ai/models/:name/test', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = TestModelSchema.safeParse(req.body);
      if (!parsed.success) {
        return next(new AppError('Invalid test prompt payload.', 400, 'INVALID_TEST_PROMPT', parsed.error.issues));
      }
      const name = decodeURIComponent(req.params.name);
      const result = await modelPlaygroundService.testModel({
        model: name,
        prompt: parsed.data.prompt,
        formatJson: parsed.data.formatJson,
        temperature: parsed.data.temperature,
        numPredict: parsed.data.numPredict
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/local-ai/models/:name/unload', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const name = decodeURIComponent(req.params.name);
      const result = await modelInventoryService.unloadModel(name);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/local-ai/models/:name', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = DeleteConfirmSchema.safeParse(req.body);
      if (!parsed.success) {
        return next(
          new AppError('Explicit confirmation ({ confirm: true }) is required before deleting a model.', 400, 'CONFIRMATION_REQUIRED')
        );
      }
      const name = decodeURIComponent(req.params.name);
      const assignedCaps = modelCapabilitiesService.getCapabilitiesAssignedToModel(name);
      if (assignedCaps.length > 0) {
        return next(
          new AppError(
            `Model '${name}' is currently assigned to: ${assignedCaps.join(', ')}. Reassign or clear those capabilities before deleting.`,
            409,
            'ASSIGNED_MODEL_PROTECTED'
          )
        );
      }
      const result = await modelInventoryService.deleteModel(name);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/local-ai/compare', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = CompareModelsSchema.safeParse(req.body);
      if (!parsed.success) {
        return next(new AppError('Provide 2-4 models and a prompt to compare.', 400, 'INVALID_COMPARE_REQUEST', parsed.error.issues));
      }
      const result = await modelPlaygroundService.compareModels(parsed.data);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/local-ai/assignments', (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.json({ assignments: modelCapabilitiesService.getAssignments() });
    } catch (err) {
      next(err);
    }
  });

  router.put('/local-ai/assignments', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = AssignCapabilitySchema.safeParse(req.body);
      if (!parsed.success) {
        return next(new AppError('Invalid capability assignment payload.', 400, 'INVALID_ASSIGNMENT', parsed.error.issues));
      }
      const assignments = await modelCapabilitiesService.assignCapabilityModel(
        parsed.data.capability as ReleascopeAiCapabilityKey,
        parsed.data.model
      );
      res.json({ assignments });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/local-ai/assignments/:capability', (req: Request, res: Response, next: NextFunction) => {
    try {
      const capSchema = z.enum([
        'aiCommandCenter',
        'incidentIntelligence',
        'changeRisk',
        'releaseReadiness',
        'releaseNotes',
        'repositoryQa',
        'visionAnalysis',
        'embedding'
      ]);
      const parsed = capSchema.safeParse(req.params.capability);
      if (!parsed.success) {
        return next(new AppError('Invalid capability key.', 400, 'INVALID_CAPABILITY'));
      }
      const assignments = modelCapabilitiesService.clearCapabilityModel(parsed.data);
      res.json({ assignments });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export const ollamaManagementRouter = createOllamaManagementRouter();
