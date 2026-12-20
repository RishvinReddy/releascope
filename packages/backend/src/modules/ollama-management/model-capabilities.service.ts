import { config } from '../../config.js';
import { getDatabase } from '../../database/database.js';
import { AppError } from '../../middleware/errorHandler.js';
import { ollamaClient, OllamaClient } from '../ai/ollama.client.js';
import { modelInventoryService, ModelInventoryService } from './model-inventory.service.js';
import type {
  ModelAssignmentMap,
  ReleascopeAiCapabilityKey
} from './ollama-management.types.js';

const SETTINGS_KEY = 'local_ai.model_assignments';

const CAPABILITY_REQUIREMENTS: Record<ReleascopeAiCapabilityKey, string | null> = {
  aiCommandCenter: null,
  incidentIntelligence: null,
  changeRisk: null,
  releaseReadiness: null,
  releaseNotes: null,
  repositoryQa: null,
  visionAnalysis: 'vision',
  embedding: 'embedding'
};

export class ModelCapabilitiesService {
  constructor(
    private readonly client: OllamaClient = ollamaClient,
    private readonly inventorySvc: ModelInventoryService = modelInventoryService
  ) {}

  public getDefaultAssignments(): ModelAssignmentMap {
    const baseModel = this.client.getTargetModel() || config.ollamaModel || 'qwen3.5:9b';
    return {
      aiCommandCenter: baseModel,
      incidentIntelligence: baseModel,
      changeRisk: baseModel,
      releaseReadiness: baseModel,
      releaseNotes: baseModel,
      repositoryQa: baseModel,
      visionAnalysis: baseModel,
      embedding: ''
    };
  }

  public getAssignments(): ModelAssignmentMap {
    const defaults = this.getDefaultAssignments();
    try {
      const db = getDatabase();
      const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get(SETTINGS_KEY) as
        | { value: string }
        | undefined;
      if (!row?.value) return defaults;
      const parsed = JSON.parse(row.value) as Partial<ModelAssignmentMap>;
      return {
        ...defaults,
        ...parsed
      };
    } catch {
      return defaults;
    }
  }

  public getModelForCapability(capability: ReleascopeAiCapabilityKey): string {
    const map = this.getAssignments();
    return map[capability] || this.client.getTargetModel() || config.ollamaModel || 'qwen3.5:9b';
  }

  private saveAssignments(next: ModelAssignmentMap): void {
    try {
      const db = getDatabase();
      db.prepare(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).run(SETTINGS_KEY, JSON.stringify(next), new Date().toISOString());
    } catch {
      // Non-fatal in memory-only test runs
    }
  }

  public async activateDefaultModel(modelName: string): Promise<{
    activated: boolean;
    model: string;
    assignments: ModelAssignmentMap;
  }> {
    const safeModel = this.inventorySvc.validateModelName(modelName);
    const installed = await this.inventorySvc.listInstalledModels();
    const found = installed.find((m) => m.name === safeModel);
    if (!found) {
      throw new AppError(
        `Model '${safeModel}' is not installed in local Ollama. Install it first before activating.`,
        404,
        'MODEL_NOT_INSTALLED'
      );
    }

    this.client.setTargetModel(safeModel);
    const current = this.getAssignments();
    const updated: ModelAssignmentMap = {
      ...current,
      aiCommandCenter: safeModel,
      incidentIntelligence: safeModel,
      changeRisk: safeModel,
      releaseReadiness: safeModel,
      releaseNotes: safeModel,
      repositoryQa: safeModel,
      visionAnalysis: found.capabilities.includes('vision') ? safeModel : current.visionAnalysis
    };
    this.saveAssignments(updated);

    return {
      activated: true,
      model: safeModel,
      assignments: updated
    };
  }

  public async assignCapabilityModel(
    capability: ReleascopeAiCapabilityKey,
    modelName: string
  ): Promise<ModelAssignmentMap> {
    const safeModel = this.inventorySvc.validateModelName(modelName);
    const installed = await this.inventorySvc.listInstalledModels();
    const found = installed.find((m) => m.name === safeModel);
    if (!found) {
      throw new AppError(`Model '${safeModel}' is not installed.`, 404, 'MODEL_NOT_INSTALLED');
    }

    const requiredCap = CAPABILITY_REQUIREMENTS[capability];
    if (requiredCap && found.capabilities.length > 0 && !found.capabilities.includes(requiredCap)) {
      throw new AppError(
        `Model '${safeModel}' does not advertise required '${requiredCap}' capability for '${capability}'.`,
        400,
        'UNSUPPORTED_MODEL_CAPABILITY'
      );
    }

    const current = this.getAssignments();
    const updated: ModelAssignmentMap = {
      ...current,
      [capability]: safeModel
    };
    if (capability === 'aiCommandCenter') {
      this.client.setTargetModel(safeModel);
    }
    this.saveAssignments(updated);
    return updated;
  }

  public clearCapabilityModel(capability: ReleascopeAiCapabilityKey): ModelAssignmentMap {
    const current = this.getAssignments();
    const updated: ModelAssignmentMap = {
      ...current,
      [capability]: ''
    };
    this.saveAssignments(updated);
    return updated;
  }

  public getCapabilitiesAssignedToModel(modelName: string): ReleascopeAiCapabilityKey[] {
    const assignments = this.getAssignments();
    return (Object.entries(assignments) as Array<[ReleascopeAiCapabilityKey, string]>)
      .filter(([, assigned]) => assigned === modelName)
      .map(([cap]) => cap);
  }
}

export const modelCapabilitiesService = new ModelCapabilitiesService();
