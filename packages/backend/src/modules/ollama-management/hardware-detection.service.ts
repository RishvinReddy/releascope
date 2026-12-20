import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../../config.js';
import type { HardwareProfile, HardwareSuitability } from './ollama-management.types.js';

export class HardwareDetectionService {
  private manualOverride: Partial<Pick<HardwareProfile, 'totalRamBytes' | 'freeRamBytes' | 'vramBytes' | 'diskFreeBytes' | 'gpuName'>> | null = null;

  public setManualOverride(
    override: Partial<Pick<HardwareProfile, 'totalRamBytes' | 'freeRamBytes' | 'vramBytes' | 'diskFreeBytes' | 'gpuName'>> | null
  ): void {
    this.manualOverride = override;
  }

  public detectHardware(): HardwareProfile {
    const platform = os.platform();
    const arch = os.arch();
    const cpus = os.cpus();
    const cpuModel = cpus[0]?.model || 'Unknown CPU';
    const totalRamBytes = this.manualOverride?.totalRamBytes ?? os.totalmem();
    const freeRamBytes = this.manualOverride?.freeRamBytes ?? os.freemem();
    const appleSiliconUnifiedMemory = platform === 'darwin' && arch === 'arm64';

    let diskFreeBytes: number | null = this.manualOverride?.diskFreeBytes ?? null;
    let diskTotalBytes: number | null = null;

    if (diskFreeBytes === null) {
      try {
        const targetDir = path.dirname(config.databasePath === ':memory:' ? process.cwd() : config.databasePath);
        const statFs = fs.statfsSync(targetDir);
        diskFreeBytes = statFs.bavail * statFs.bsize;
        diskTotalBytes = statFs.blocks * statFs.bsize;
      } catch {
        diskFreeBytes = null;
        diskTotalBytes = null;
      }
    }

    const gpuName =
      this.manualOverride?.gpuName ??
      (appleSiliconUnifiedMemory ? 'Apple Silicon Unified GPU (Metal)' : null);
    const vramBytes =
      this.manualOverride?.vramBytes ??
      (appleSiliconUnifiedMemory ? Math.round(totalRamBytes * 0.75) : null);

    const notes: string[] = [
      'Suitability classifications are estimates based on detected memory, model size, and typical runtime overhead.',
      'Actual memory consumption depends on context length, quantization, concurrent requests, and GPU/CPU layer offloading.'
    ];
    if (!appleSiliconUnifiedMemory && vramBytes === null) {
      notes.push('Discrete GPU VRAM could not be directly queried; estimates use system RAM.');
    }

    return {
      detectedAt: new Date().toISOString(),
      os: `${os.type()} ${os.release()}`,
      platform,
      arch,
      cpuModel,
      cpuCores: cpus.length,
      totalRamBytes,
      freeRamBytes,
      appleSiliconUnifiedMemory,
      gpuName,
      vramBytes,
      diskFreeBytes,
      diskTotalBytes,
      detectionSource: this.manualOverride ? 'manual_override' : 'detected',
      notes
    };
  }

  public estimateSuitability(params: {
    sizeBytes?: number;
    parameterSize?: string;
    hardware?: HardwareProfile;
  }): HardwareSuitability {
    const hw = params.hardware || this.detectHardware();
    let baseModelBytes = params.sizeBytes && params.sizeBytes > 0 ? params.sizeBytes : 0;

    if (baseModelBytes === 0 && params.parameterSize) {
      const match = params.parameterSize.trim().match(/^(\d+(?:\.\d+)?)\s*([BMK])$/i);
      if (match) {
        const val = parseFloat(match[1]);
        const unit = match[2].toUpperCase();
        const billions = unit === 'B' ? val : unit === 'M' ? val / 1000 : val / 1_000_000;
        // Approximate Q4_K_M footprint (~0.62 GB per 1B parameters)
        baseModelBytes = Math.round(billions * 0.62 * 1024 * 1024 * 1024);
      }
    }

    if (baseModelBytes === 0) {
      return {
        level: 'unknown',
        reason: 'Model size and parameter count metadata are unavailable to estimate memory requirements.',
        estimatedMemoryBytes: null,
        isEstimate: true
      };
    }

    // Account for KV cache + runtime overhead (~1.25x model weights)
    const estimatedMemoryBytes = Math.round(baseModelBytes * 1.25);
    const effectivePoolBytes =
      hw.appleSiliconUnifiedMemory && hw.vramBytes
        ? hw.vramBytes
        : hw.vramBytes && hw.vramBytes > estimatedMemoryBytes
          ? hw.vramBytes
          : hw.totalRamBytes;

    const ratio = estimatedMemoryBytes / Math.max(1, effectivePoolBytes);
    const diskTight = hw.diskFreeBytes !== null && baseModelBytes > hw.diskFreeBytes;

    if (diskTight) {
      return {
        level: 'not_recommended',
        reason: 'Estimated download size exceeds detected free disk space.',
        estimatedMemoryBytes,
        isEstimate: true
      };
    }

    if (ratio <= 0.65) {
      return {
        level: 'suitable',
        reason: 'Estimated runtime memory fits comfortably within detected system/unified memory.',
        estimatedMemoryBytes,
        isEstimate: true
      };
    }

    if (ratio <= 0.92) {
      return {
        level: 'constrained',
        reason: 'Estimated memory is close to available capacity; smaller context lengths or CPU offloading may be needed.',
        estimatedMemoryBytes,
        isEstimate: true
      };
    }

    return {
      level: 'not_recommended',
      reason: 'Estimated memory requirements exceed comfortable capacity on detected hardware.',
      estimatedMemoryBytes,
      isEstimate: true
    };
  }
}

export const hardwareDetectionService = new HardwareDetectionService();
