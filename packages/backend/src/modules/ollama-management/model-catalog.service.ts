import { hardwareDetectionService, HardwareDetectionService } from './hardware-detection.service.js';
import { MODEL_TAG_REGEX } from './model-inventory.service.js';
import type {
  ModelCatalogEntry,
  ModelCategory,
  ModelCapability
} from './ollama-management.types.js';

const CURATED_CATALOG: Array<Omit<ModelCatalogEntry, 'installed' | 'installedTags' | 'suitability'>> = [
  {
    id: 'qwen3.5',
    name: 'qwen3.5',
    family: 'Qwen 3.5',
    publisher: 'Qwen / Alibaba',
    description: 'Multimodal general-reasoning and coding model family with tool calling and vision capabilities.',
    categories: ['general', 'coding', 'reasoning', 'vision'],
    capabilities: ['completion', 'coding', 'reasoning', 'vision', 'tools'],
    defaultTag: 'qwen3.5:9b',
    parameterSize: '9B',
    contextLength: 262144,
    estimatedDownloadBytes: 7_600_000_000,
    license: 'Apache-2.0',
    sourceUrl: 'https://ollama.com/library/qwen3.5',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [
      { tag: 'qwen3.5:0.8b', parameterSize: '0.8B', estimatedDownloadBytes: 700_000_000 },
      { tag: 'qwen3.5:2b', parameterSize: '2B', estimatedDownloadBytes: 1_700_000_000 },
      { tag: 'qwen3.5:4b', parameterSize: '4B', estimatedDownloadBytes: 3_400_000_000 },
      { tag: 'qwen3.5:9b', parameterSize: '9B', estimatedDownloadBytes: 7_600_000_000 },
      { tag: 'qwen3.5:27b', parameterSize: '27B', estimatedDownloadBytes: 17_000_000_000 }
    ]
  },
  {
    id: 'qwen3-coder',
    name: 'qwen3-coder',
    family: 'Qwen3-Coder',
    publisher: 'Qwen / Alibaba',
    description: 'Agentic coding and repository-level software engineering models.',
    categories: ['coding', 'reasoning'],
    capabilities: ['completion', 'coding', 'tools'],
    defaultTag: 'qwen3-coder:30b',
    parameterSize: '30B',
    estimatedDownloadBytes: 19_000_000_000,
    sourceUrl: 'https://ollama.com/library/qwen3-coder',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [
      { tag: 'qwen3-coder:30b', parameterSize: '30B', estimatedDownloadBytes: 19_000_000_000 }
    ]
  },
  {
    id: 'qwen2.5-coder',
    name: 'qwen2.5-coder',
    family: 'Qwen 2.5 Coder',
    publisher: 'Qwen / Alibaba',
    description: 'Code-specialized models for code explanation, patch review, and unit test generation.',
    categories: ['coding', 'lightweight'],
    capabilities: ['completion', 'coding'],
    defaultTag: 'qwen2.5-coder:7b',
    parameterSize: '7B',
    estimatedDownloadBytes: 4_700_000_000,
    license: 'Apache-2.0',
    sourceUrl: 'https://ollama.com/library/qwen2.5-coder',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [
      { tag: 'qwen2.5-coder:1.5b', parameterSize: '1.5B', estimatedDownloadBytes: 1_000_000_000 },
      { tag: 'qwen2.5-coder:3b', parameterSize: '3B', estimatedDownloadBytes: 1_900_000_000 },
      { tag: 'qwen2.5-coder:7b', parameterSize: '7B', estimatedDownloadBytes: 4_700_000_000 },
      { tag: 'qwen2.5-coder:14b', parameterSize: '14B', estimatedDownloadBytes: 9_000_000_000 }
    ]
  },
  {
    id: 'deepseek-r1',
    name: 'deepseek-r1',
    family: 'DeepSeek-R1',
    publisher: 'DeepSeek',
    description: 'Open reasoning models trained for step-by-step analytical problem solving and diagnostics.',
    categories: ['reasoning', 'general'],
    capabilities: ['completion', 'reasoning'],
    defaultTag: 'deepseek-r1:8b',
    parameterSize: '8B',
    estimatedDownloadBytes: 4_900_000_000,
    license: 'MIT',
    sourceUrl: 'https://ollama.com/library/deepseek-r1',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [
      { tag: 'deepseek-r1:1.5b', parameterSize: '1.5B', estimatedDownloadBytes: 1_100_000_000 },
      { tag: 'deepseek-r1:7b', parameterSize: '7B', estimatedDownloadBytes: 4_700_000_000 },
      { tag: 'deepseek-r1:8b', parameterSize: '8B', estimatedDownloadBytes: 4_900_000_000 },
      { tag: 'deepseek-r1:14b', parameterSize: '14B', estimatedDownloadBytes: 9_000_000_000 }
    ]
  },
  {
    id: 'deepseek-coder-v2',
    name: 'deepseek-coder-v2',
    family: 'DeepSeek Coder',
    publisher: 'DeepSeek',
    description: 'Mixture-of-experts coding model for code generation, debugging, and diff interpretation.',
    categories: ['coding'],
    capabilities: ['completion', 'coding'],
    defaultTag: 'deepseek-coder-v2:16b',
    parameterSize: '16B',
    estimatedDownloadBytes: 8_900_000_000,
    sourceUrl: 'https://ollama.com/library/deepseek-coder-v2',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [
      { tag: 'deepseek-coder-v2:16b', parameterSize: '16B', estimatedDownloadBytes: 8_900_000_000 }
    ]
  },
  {
    id: 'llama3.2',
    name: 'llama3.2',
    family: 'Llama 3.2',
    publisher: 'Meta',
    description: 'Lightweight multilingual models suited for low-latency local summarization and edge devices.',
    categories: ['general', 'lightweight'],
    capabilities: ['completion', 'tools'],
    defaultTag: 'llama3.2:3b',
    parameterSize: '3B',
    estimatedDownloadBytes: 2_000_000_000,
    sourceUrl: 'https://ollama.com/library/llama3.2',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [
      { tag: 'llama3.2:1b', parameterSize: '1B', estimatedDownloadBytes: 1_300_000_000 },
      { tag: 'llama3.2:3b', parameterSize: '3B', estimatedDownloadBytes: 2_000_000_000 }
    ]
  },
  {
    id: 'llama3.2-vision',
    name: 'llama3.2-vision',
    family: 'Llama Vision',
    publisher: 'Meta',
    description: 'Multimodal Llama model for visual UI inspection, screenshots, and chart analysis.',
    categories: ['vision', 'general'],
    capabilities: ['completion', 'vision'],
    defaultTag: 'llama3.2-vision:11b',
    parameterSize: '11B',
    estimatedDownloadBytes: 7_900_000_000,
    sourceUrl: 'https://ollama.com/library/llama3.2-vision',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [
      { tag: 'llama3.2-vision:11b', parameterSize: '11B', estimatedDownloadBytes: 7_900_000_000 }
    ]
  },
  {
    id: 'gemma3',
    name: 'gemma3',
    family: 'Gemma 3',
    publisher: 'Google',
    description: 'Single-GPU / unified-memory multimodal models with 128K context and vision support on 4B+ tags.',
    categories: ['general', 'vision', 'lightweight'],
    capabilities: ['completion', 'vision'],
    defaultTag: 'gemma3:4b',
    parameterSize: '4B',
    contextLength: 131072,
    estimatedDownloadBytes: 3_300_000_000,
    sourceUrl: 'https://ollama.com/library/gemma3',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [
      { tag: 'gemma3:1b', parameterSize: '1B', estimatedDownloadBytes: 815_000_000 },
      { tag: 'gemma3:4b', parameterSize: '4B', estimatedDownloadBytes: 3_300_000_000 },
      { tag: 'gemma3:12b', parameterSize: '12B', estimatedDownloadBytes: 8_100_000_000 }
    ]
  },
  {
    id: 'mistral',
    name: 'mistral',
    family: 'Mistral',
    publisher: 'Mistral AI',
    description: 'General-purpose 7B instruction and function-calling model.',
    categories: ['general'],
    capabilities: ['completion', 'tools'],
    defaultTag: 'mistral:7b',
    parameterSize: '7B',
    estimatedDownloadBytes: 4_100_000_000,
    license: 'Apache-2.0',
    sourceUrl: 'https://ollama.com/library/mistral',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [{ tag: 'mistral:7b', parameterSize: '7B', estimatedDownloadBytes: 4_100_000_000 }]
  },
  {
    id: 'devstral',
    name: 'devstral',
    family: 'Devstral',
    publisher: 'Mistral AI',
    description: 'Agentic software engineering model built for codebase exploration and issue resolution.',
    categories: ['coding', 'reasoning'],
    capabilities: ['completion', 'coding', 'tools'],
    defaultTag: 'devstral:24b',
    parameterSize: '24B',
    estimatedDownloadBytes: 14_000_000_000,
    license: 'Apache-2.0',
    sourceUrl: 'https://ollama.com/library/devstral',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [{ tag: 'devstral:24b', parameterSize: '24B', estimatedDownloadBytes: 14_000_000_000 }]
  },
  {
    id: 'phi4',
    name: 'phi4',
    family: 'Phi',
    publisher: 'Microsoft',
    description: 'Compact 14B reasoning model for structured output and STEM tasks.',
    categories: ['general', 'reasoning'],
    capabilities: ['completion', 'reasoning'],
    defaultTag: 'phi4:14b',
    parameterSize: '14B',
    estimatedDownloadBytes: 9_100_000_000,
    license: 'MIT',
    sourceUrl: 'https://ollama.com/library/phi4',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [{ tag: 'phi4:14b', parameterSize: '14B', estimatedDownloadBytes: 9_100_000_000 }]
  },
  {
    id: 'phi4-mini',
    name: 'phi4-mini',
    family: 'Phi',
    publisher: 'Microsoft',
    description: 'Lightweight 3.8B model for constrained-memory local inference.',
    categories: ['lightweight', 'general'],
    capabilities: ['completion', 'tools'],
    defaultTag: 'phi4-mini:3.8b',
    parameterSize: '3.8B',
    estimatedDownloadBytes: 2_500_000_000,
    license: 'MIT',
    sourceUrl: 'https://ollama.com/library/phi4-mini',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [{ tag: 'phi4-mini:3.8b', parameterSize: '3.8B', estimatedDownloadBytes: 2_500_000_000 }]
  },
  {
    id: 'codegemma',
    name: 'codegemma',
    family: 'CodeGemma',
    publisher: 'Google',
    description: 'Lightweight code completion and infilling model.',
    categories: ['coding', 'lightweight'],
    capabilities: ['completion', 'coding'],
    defaultTag: 'codegemma:7b',
    parameterSize: '7B',
    estimatedDownloadBytes: 5_000_000_000,
    sourceUrl: 'https://ollama.com/library/codegemma',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [
      { tag: 'codegemma:2b', parameterSize: '2B', estimatedDownloadBytes: 1_600_000_000 },
      { tag: 'codegemma:7b', parameterSize: '7B', estimatedDownloadBytes: 5_000_000_000 }
    ]
  },
  {
    id: 'starcoder2',
    name: 'starcoder2',
    family: 'StarCoder',
    publisher: 'BigCode',
    description: 'Open-weights code generation model trained across 600+ programming languages.',
    categories: ['coding', 'lightweight'],
    capabilities: ['completion', 'coding'],
    defaultTag: 'starcoder2:3b',
    parameterSize: '3B',
    estimatedDownloadBytes: 1_700_000_000,
    sourceUrl: 'https://ollama.com/library/starcoder2',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [
      { tag: 'starcoder2:3b', parameterSize: '3B', estimatedDownloadBytes: 1_700_000_000 },
      { tag: 'starcoder2:7b', parameterSize: '7B', estimatedDownloadBytes: 4_000_000_000 }
    ]
  },
  {
    id: 'codellama',
    name: 'codellama',
    family: 'CodeLlama',
    publisher: 'Meta',
    description: 'Code synthesis and explanation model.',
    categories: ['coding'],
    capabilities: ['completion', 'coding'],
    defaultTag: 'codellama:7b',
    parameterSize: '7B',
    estimatedDownloadBytes: 3_800_000_000,
    sourceUrl: 'https://ollama.com/library/codellama',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [
      { tag: 'codellama:7b', parameterSize: '7B', estimatedDownloadBytes: 3_800_000_000 },
      { tag: 'codellama:13b', parameterSize: '13B', estimatedDownloadBytes: 7_400_000_000 }
    ]
  },
  {
    id: 'qwen2.5vl',
    name: 'qwen2.5vl',
    family: 'Qwen-VL',
    publisher: 'Qwen / Alibaba',
    description: 'Vision-language model for screenshot parsing, OCR, and UI/diagram analysis.',
    categories: ['vision'],
    capabilities: ['completion', 'vision'],
    defaultTag: 'qwen2.5vl:7b',
    parameterSize: '7B',
    estimatedDownloadBytes: 6_000_000_000,
    sourceUrl: 'https://ollama.com/library/qwen2.5vl',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [
      { tag: 'qwen2.5vl:3b', parameterSize: '3B', estimatedDownloadBytes: 3_200_000_000 },
      { tag: 'qwen2.5vl:7b', parameterSize: '7B', estimatedDownloadBytes: 6_000_000_000 }
    ]
  },
  {
    id: 'llava',
    name: 'llava',
    family: 'LLaVA',
    publisher: 'LLaVA Team',
    description: 'Open multimodal assistant combining CLIP vision encoder with Vicuna/Llama.',
    categories: ['vision'],
    capabilities: ['completion', 'vision'],
    defaultTag: 'llava:7b',
    parameterSize: '7B',
    estimatedDownloadBytes: 4_700_000_000,
    sourceUrl: 'https://ollama.com/library/llava',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [{ tag: 'llava:7b', parameterSize: '7B', estimatedDownloadBytes: 4_700_000_000 }]
  },
  {
    id: 'moondream',
    name: 'moondream',
    family: 'Moondream',
    publisher: 'Vikhyat',
    description: 'Ultra-compact 1.8B vision-language model for edge image inspection.',
    categories: ['vision', 'lightweight'],
    capabilities: ['completion', 'vision'],
    defaultTag: 'moondream:1.8b',
    parameterSize: '1.8B',
    estimatedDownloadBytes: 1_700_000_000,
    license: 'Apache-2.0',
    sourceUrl: 'https://ollama.com/library/moondream',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [{ tag: 'moondream:1.8b', parameterSize: '1.8B', estimatedDownloadBytes: 1_700_000_000 }]
  },
  {
    id: 'nomic-embed-text',
    name: 'nomic-embed-text',
    family: 'Nomic Embed',
    publisher: 'Nomic AI',
    description: 'High-performing open embedding model with large context window for semantic repository search.',
    categories: ['embedding', 'lightweight'],
    capabilities: ['embedding'],
    defaultTag: 'nomic-embed-text:latest',
    parameterSize: '137M',
    contextLength: 8192,
    estimatedDownloadBytes: 274_000_000,
    license: 'Apache-2.0',
    sourceUrl: 'https://ollama.com/library/nomic-embed-text',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [{ tag: 'nomic-embed-text:latest', parameterSize: '137M', estimatedDownloadBytes: 274_000_000 }]
  },
  {
    id: 'bge-m3',
    name: 'bge-m3',
    family: 'BGE-M3',
    publisher: 'BAAI',
    description: 'Multi-functionality, multi-linguality, multi-granularity text embedding model.',
    categories: ['embedding'],
    capabilities: ['embedding'],
    defaultTag: 'bge-m3:latest',
    parameterSize: '567M',
    estimatedDownloadBytes: 1_200_000_000,
    license: 'MIT',
    sourceUrl: 'https://ollama.com/library/bge-m3',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [{ tag: 'bge-m3:latest', parameterSize: '567M', estimatedDownloadBytes: 1_200_000_000 }]
  },
  {
    id: 'qwen3-embedding',
    name: 'qwen3-embedding',
    family: 'Qwen3 Embedding',
    publisher: 'Qwen / Alibaba',
    description: 'Dedicated embedding models from the Qwen3 family for code & document retrieval.',
    categories: ['embedding'],
    capabilities: ['embedding'],
    defaultTag: 'qwen3-embedding:0.6b',
    parameterSize: '0.6B',
    estimatedDownloadBytes: 639_000_000,
    license: 'Apache-2.0',
    sourceUrl: 'https://ollama.com/library/qwen3-embedding',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [
      { tag: 'qwen3-embedding:0.6b', parameterSize: '0.6B', estimatedDownloadBytes: 639_000_000 },
      { tag: 'qwen3-embedding:4b', parameterSize: '4B', estimatedDownloadBytes: 2_500_000_000 }
    ]
  },
  {
    id: 'embeddinggemma',
    name: 'embeddinggemma',
    family: 'EmbeddingGemma',
    publisher: 'Google',
    description: 'Lightweight 300M embedding model from Google for on-device semantic search.',
    categories: ['embedding', 'lightweight'],
    capabilities: ['embedding'],
    defaultTag: 'embeddinggemma:300m',
    parameterSize: '300M',
    estimatedDownloadBytes: 622_000_000,
    sourceUrl: 'https://ollama.com/library/embeddinggemma',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [{ tag: 'embeddinggemma:300m', parameterSize: '300M', estimatedDownloadBytes: 622_000_000 }]
  },
  {
    id: 'all-minilm',
    name: 'all-minilm',
    family: 'All-MiniLM',
    publisher: 'Sentence-Transformers',
    description: 'Fast, ultra-small sentence embeddings for rapid similarity indexing.',
    categories: ['embedding', 'lightweight'],
    capabilities: ['embedding'],
    defaultTag: 'all-minilm:l6-v2',
    parameterSize: '23M',
    estimatedDownloadBytes: 46_000_000,
    license: 'Apache-2.0',
    sourceUrl: 'https://ollama.com/library/all-minilm',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [{ tag: 'all-minilm:l6-v2', parameterSize: '23M', estimatedDownloadBytes: 46_000_000 }]
  },
  {
    id: 'mxbai-embed-large',
    name: 'mxbai-embed-large',
    family: 'mxbai-embed-large',
    publisher: 'Mixedbread AI',
    description: 'State-of-the-art large English embedding model.',
    categories: ['embedding'],
    capabilities: ['embedding'],
    defaultTag: 'mxbai-embed-large:latest',
    parameterSize: '335M',
    estimatedDownloadBytes: 670_000_000,
    license: 'Apache-2.0',
    sourceUrl: 'https://ollama.com/library/mxbai-embed-large',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [{ tag: 'mxbai-embed-large:latest', parameterSize: '335M', estimatedDownloadBytes: 670_000_000 }]
  },
  {
    id: 'smollm2',
    name: 'smollm2',
    family: 'SmolLM',
    publisher: 'HuggingFaceTB',
    description: 'Compact on-device language models built for constrained-RAM workstations.',
    categories: ['lightweight', 'general'],
    capabilities: ['completion'],
    defaultTag: 'smollm2:1.7b',
    parameterSize: '1.7B',
    estimatedDownloadBytes: 1_800_000_000,
    license: 'Apache-2.0',
    sourceUrl: 'https://ollama.com/library/smollm2',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [
      { tag: 'smollm2:360m', parameterSize: '360M', estimatedDownloadBytes: 726_000_000 },
      { tag: 'smollm2:1.7b', parameterSize: '1.7B', estimatedDownloadBytes: 1_800_000_000 }
    ]
  },
  {
    id: 'tinyllama',
    name: 'tinyllama',
    family: 'TinyLlama',
    publisher: 'TinyLlama',
    description: 'Ultra-lightweight 1.1B Llama-architecture model for minimal memory footprints.',
    categories: ['lightweight'],
    capabilities: ['completion'],
    defaultTag: 'tinyllama:1.1b',
    parameterSize: '1.1B',
    estimatedDownloadBytes: 638_000_000,
    license: 'Apache-2.0',
    sourceUrl: 'https://ollama.com/library/tinyllama',
    catalogSource: 'curated_registry',
    availability: 'available',
    variants: [{ tag: 'tinyllama:1.1b', parameterSize: '1.1B', estimatedDownloadBytes: 638_000_000 }]
  }
];

export class ModelCatalogService {
  private liveLibraryCache: { fetchedAt: number; names: string[] } | null = null;
  private readonly cacheTtlMs = 15 * 60 * 1000;

  constructor(private readonly hardwareSvc: HardwareDetectionService = hardwareDetectionService) {}

  private async fetchLiveLibraryNames(): Promise<string[]> {
    if (this.liveLibraryCache && Date.now() - this.liveLibraryCache.fetchedAt < this.cacheTtlMs) {
      return this.liveLibraryCache.names;
    }

    try {
      const res = await fetch('https://ollama.com/library', {
        method: 'GET',
        headers: { Accept: 'text/html' },
        signal: AbortSignal.timeout(4000)
      });
      if (!res.ok) return [];
      const html = await res.text();
      const matches = [...html.matchAll(/href="\/library\/([a-zA-Z0-9._-]+)"/g)].map((m) => m[1]);
      const unique = [...new Set(matches)].slice(0, 120);
      this.liveLibraryCache = { fetchedAt: Date.now(), names: unique };
      return unique;
    } catch {
      return [];
    }
  }

  public isAllowedCatalogOrTag(modelName: string): boolean {
    const trimmed = modelName.trim();
    if (!MODEL_TAG_REGEX.test(trimmed)) return false;
    const baseName = trimmed.split(':')[0].toLowerCase();
    if (CURATED_CATALOG.some((c) => c.name.toLowerCase() === baseName)) return true;
    if (this.liveLibraryCache?.names.some((n) => n.toLowerCase() === baseName)) return true;
    return false;
  }

  public async resolveIdentifier(
    rawIdentifier: string,
    installedTags: string[] = []
  ): Promise<{
    identifier: string;
    baseName: string;
    tag: string;
    alreadyInstalled: boolean;
    catalogMatch: ModelCatalogEntry | null;
    libraryReachable: boolean | null;
    suitability: ReturnType<HardwareDetectionService['estimateSuitability']>;
    sourceUrl: string;
  }> {
    const trimmed = typeof rawIdentifier === 'string' ? rawIdentifier.trim() : '';
    if (!trimmed || /^https?:\/\//i.test(trimmed) || trimmed.includes('://') || trimmed.includes('..') || !MODEL_TAG_REGEX.test(trimmed)) {
      throw new Error('Invalid Ollama model identifier. Use format like "qwen3.5:9b" or "llama3.2:3b" without URLs or shell characters.');
    }

    const [baseName, tagPart] = trimmed.split(':');
    const tag = tagPart || 'latest';
    const normalizedId = tagPart ? trimmed : `${baseName}:latest`;
    const installedSet = new Set(installedTags);
    const alreadyInstalled = installedSet.has(trimmed) || installedSet.has(normalizedId);

    const catalogRes = await this.getCatalog({ installedTags });
    const match = catalogRes.models.find((m) => m.name.toLowerCase() === baseName.toLowerCase()) || null;
    const matchedVariant = match?.variants.find((v) => v.tag.toLowerCase() === normalizedId.toLowerCase());

    let libraryReachable: boolean | null = match ? true : null;
    if (libraryReachable === null) {
      try {
        const res = await fetch(`https://ollama.com/library/${encodeURIComponent(baseName)}`, {
          method: 'HEAD',
          signal: AbortSignal.timeout(3500)
        });
        libraryReachable = res.ok;
      } catch {
        libraryReachable = null;
      }
    }

    const suitability = this.hardwareSvc.estimateSuitability({
      sizeBytes: matchedVariant?.estimatedDownloadBytes ?? match?.estimatedDownloadBytes,
      parameterSize: matchedVariant?.parameterSize ?? match?.parameterSize
    });

    return {
      identifier: normalizedId,
      baseName,
      tag,
      alreadyInstalled,
      catalogMatch: match,
      libraryReachable,
      suitability,
      sourceUrl: `https://ollama.com/library/${encodeURIComponent(baseName)}`
    };
  }

  public async getCatalog(params?: {
    search?: string;
    category?: ModelCategory | 'all';
    capability?: ModelCapability | 'all';
    installedFilter?: 'all' | 'installed' | 'not_installed';
    suitabilityFilter?: 'all' | 'suitable' | 'constrained';
    sortBy?: 'name' | 'size' | 'suitability';
    page?: number;
    perPage?: number;
    refresh?: boolean;
    installedTags?: string[];
  }): Promise<{
    models: ModelCatalogEntry[];
    totalCount: number;
    page: number;
    perPage: number;
    hasNextPage: boolean;
    liveRegistrySynced: boolean;
    lastRefreshedAt: string | null;
  }> {
    if (params?.refresh) {
      this.liveLibraryCache = null;
    }
    const liveNames = await this.fetchLiveLibraryNames();
    const installedSet = new Set(params?.installedTags || []);
    const hw = this.hardwareSvc.detectHardware();

    const byName = new Map<string, ModelCatalogEntry>();

    for (const item of CURATED_CATALOG) {
      const matchingInstalled = [...installedSet].filter(
        (tag) => tag === item.name || tag.startsWith(`${item.name}:`)
      );
      byName.set(item.name, {
        ...item,
        installed: matchingInstalled.length > 0,
        installedTags: matchingInstalled,
        suitability: this.hardwareSvc.estimateSuitability({
          sizeBytes: item.estimatedDownloadBytes,
          parameterSize: item.parameterSize,
          hardware: hw
        })
      });
    }

    for (const remoteName of liveNames) {
      if (!byName.has(remoteName) && MODEL_TAG_REGEX.test(remoteName)) {
        const matchingInstalled = [...installedSet].filter(
          (tag) => tag === remoteName || tag.startsWith(`${remoteName}:`)
        );
        byName.set(remoteName, {
          id: remoteName,
          name: remoteName,
          family: remoteName,
          publisher: 'Ollama Library',
          description: 'Discovered from the official Ollama model library.',
          categories: ['general'],
          capabilities: ['completion'],
          variants: [{ tag: `${remoteName}:latest`, parameterSize: 'Unknown' }],
          defaultTag: `${remoteName}:latest`,
          sourceUrl: `https://ollama.com/library/${encodeURIComponent(remoteName)}`,
          catalogSource: 'ollama_library',
          availability: 'available',
          installed: matchingInstalled.length > 0,
          installedTags: matchingInstalled,
          suitability: {
            level: 'unknown',
            reason: 'Inspect specific tag metadata before downloading.',
            estimatedMemoryBytes: null,
            isEstimate: true
          }
        });
      }
    }

    let list = Array.from(byName.values());
    const q = (params?.search || '').trim().toLowerCase();
    if (q) {
      list = list.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.family.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q) ||
          m.capabilities.some((c) => c.toLowerCase().includes(q))
      );
    }

    if (params?.category && params.category !== 'all') {
      list = list.filter((m) => m.categories.includes(params.category as ModelCategory));
    }

    if (params?.capability && params.capability !== 'all') {
      list = list.filter((m) => m.capabilities.includes(params.capability as ModelCapability));
    }

    if (params?.installedFilter === 'installed') {
      list = list.filter((m) => m.installed);
    } else if (params?.installedFilter === 'not_installed') {
      list = list.filter((m) => !m.installed);
    }

    if (params?.suitabilityFilter === 'suitable') {
      list = list.filter((m) => m.suitability?.level === 'suitable');
    } else if (params?.suitabilityFilter === 'constrained') {
      list = list.filter((m) => m.suitability?.level === 'constrained' || m.suitability?.level === 'suitable');
    }

    if (params?.sortBy === 'name') {
      list.sort((a, b) => a.family.localeCompare(b.family));
    } else if (params?.sortBy === 'size') {
      list.sort((a, b) => (a.estimatedDownloadBytes ?? Number.MAX_SAFE_INTEGER) - (b.estimatedDownloadBytes ?? Number.MAX_SAFE_INTEGER));
    } else if (params?.sortBy === 'suitability') {
      const rank: Record<string, number> = { suitable: 0, constrained: 1, unknown: 2, not_recommended: 3 };
      list.sort((a, b) => (rank[a.suitability?.level || 'unknown'] ?? 2) - (rank[b.suitability?.level || 'unknown'] ?? 2));
    }

    const totalCount = list.length;
    const page = Math.max(1, params?.page ?? 1);
    const perPage = Math.min(200, Math.max(1, params?.perPage ?? 200));
    const paged = list.slice((page - 1) * perPage, page * perPage);

    return {
      models: paged,
      totalCount,
      page,
      perPage,
      hasNextPage: page * perPage < totalCount,
      liveRegistrySynced: liveNames.length > 0,
      lastRefreshedAt: this.liveLibraryCache ? new Date(this.liveLibraryCache.fetchedAt).toISOString() : null
    };
  }
}

export const modelCatalogService = new ModelCatalogService();
