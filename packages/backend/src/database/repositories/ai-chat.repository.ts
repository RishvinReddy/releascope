import { randomUUID } from 'node:crypto';
import type Database from 'better-sqlite3';
import { getDatabase } from '../database.js';

export type ChatContextType =
  | 'general'
  | 'repository'
  | 'branch'
  | 'workflow_run'
  | 'commit'
  | 'analysis';

export interface AiChatConversationRecord {
  id: string;
  title: string;
  contextType: ChatContextType;
  contextId: string | null;
  contextLabel: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AiChatMessageMetadata {
  advisoryOnly: true;
  aiGenerated?: boolean;
  groundingMode: 'general' | 'repository_evidence';
  evidenceReferences: string[];
  suggestedActions: Array<{ label: string; route: string }>;
  latencyMs?: number;
  uncertainty?: string;
  error?: string;
  attachments?: Array<{
    name: string;
    mimeType: string;
    kind: 'image' | 'text' | 'binary';
    sizeBytes: number;
  }>;
  coverage?: {
    scopeMode: string;
    discoveredRepos: number;
    analyzedRepos: number;
    skippedRepos: number;
    unavailableRepos: Array<{ fullName: string; reason: string }>;
    lastRefreshedAt: string;
    source: string;
  };
}

export interface AiChatMessageRecord {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  model: string | null;
  status: string;
  metadata: AiChatMessageMetadata | null;
  createdAt: string;
}

interface ConversationRow {
  id: string;
  title: string;
  context_type: string;
  context_id: string | null;
  context_label: string | null;
  created_at: string;
  updated_at: string;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  role: string;
  content: string;
  model: string | null;
  status: string;
  metadata_json: string | null;
  created_at: string;
}

function mapConversation(row: ConversationRow): AiChatConversationRecord {
  return {
    id: row.id,
    title: row.title,
    contextType: (row.context_type as ChatContextType) || 'general',
    contextId: row.context_id,
    contextLabel: row.context_label,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapMessage(row: MessageRow): AiChatMessageRecord {
  let metadata: AiChatMessageMetadata | null = null;
  if (row.metadata_json) {
    try {
      metadata = JSON.parse(row.metadata_json) as AiChatMessageMetadata;
    } catch {
      metadata = null;
    }
  }
  return {
    id: row.id,
    conversationId: row.conversation_id,
    role: row.role === 'user' ? 'user' : 'assistant',
    content: row.content,
    model: row.model,
    status: row.status,
    metadata,
    createdAt: row.created_at
  };
}

export class AiChatRepository {
  constructor(private readonly dbProvider: () => Database.Database = getDatabase) {}

  private get db(): Database.Database {
    return this.dbProvider();
  }

  public listConversations(limit = 40): AiChatConversationRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM ai_chat_conversations ORDER BY updated_at DESC LIMIT ?')
      .all(limit) as ConversationRow[];
    return rows.map(mapConversation);
  }

  public getConversationById(id: string): AiChatConversationRecord | null {
    const row = this.db
      .prepare('SELECT * FROM ai_chat_conversations WHERE id = ?')
      .get(id) as ConversationRow | undefined;
    return row ? mapConversation(row) : null;
  }

  public createConversation(input: {
    title: string;
    contextType: ChatContextType;
    contextId?: string | null;
    contextLabel?: string | null;
  }): AiChatConversationRecord {
    const id = `conv_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO ai_chat_conversations (id, title, context_type, context_id, context_label, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.title.trim() || 'New Engineering Investigation',
        input.contextType,
        input.contextId ?? null,
        input.contextLabel ?? null,
        now,
        now
      );

    return {
      id,
      title: input.title.trim() || 'New Engineering Investigation',
      contextType: input.contextType,
      contextId: input.contextId ?? null,
      contextLabel: input.contextLabel ?? null,
      createdAt: now,
      updatedAt: now
    };
  }

  public updateConversationContext(
    id: string,
    contextType: ChatContextType,
    contextId: string | null,
    contextLabel: string | null
  ): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        'UPDATE ai_chat_conversations SET context_type = ?, context_id = ?, context_label = ?, updated_at = ? WHERE id = ?'
      )
      .run(contextType, contextId, contextLabel, now, id);
  }

  public updateConversationTitleIfDefault(id: string, newTitle: string): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE ai_chat_conversations
         SET title = ?, updated_at = ?
         WHERE id = ? AND (title = 'New Engineering Investigation' OR title = 'Releascope AI Session')`
      )
      .run(newTitle.slice(0, 80), now, id);
  }

  public deleteConversation(id: string): boolean {
    const info = this.db.prepare('DELETE FROM ai_chat_conversations WHERE id = ?').run(id);
    return info.changes > 0;
  }

  public listMessages(conversationId: string, limit = 100): AiChatMessageRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM ai_chat_messages
         WHERE conversation_id = ?
         ORDER BY created_at ASC
         LIMIT ?`
      )
      .all(conversationId, limit) as MessageRow[];
    return rows.map(mapMessage);
  }

  public addMessage(input: {
    conversationId: string;
    role: 'user' | 'assistant';
    content: string;
    model?: string | null;
    status?: string;
    metadata?: AiChatMessageMetadata | null;
  }): AiChatMessageRecord {
    const id = `msg_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const now = new Date().toISOString();
    const status = input.status || 'COMPLETED';
    const metaJson = input.metadata ? JSON.stringify(input.metadata) : null;

    this.db
      .prepare(
        `INSERT INTO ai_chat_messages (id, conversation_id, role, content, model, status, metadata_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, input.conversationId, input.role, input.content, input.model ?? null, status, metaJson, now);

    this.db
      .prepare('UPDATE ai_chat_conversations SET updated_at = ? WHERE id = ?')
      .run(now, input.conversationId);

    return {
      id,
      conversationId: input.conversationId,
      role: input.role,
      content: input.content,
      model: input.model ?? null,
      status,
      metadata: input.metadata ?? null,
      createdAt: now
    };
  }
}

export const aiChatRepository = new AiChatRepository();
