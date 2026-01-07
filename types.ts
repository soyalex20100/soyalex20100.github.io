
export enum MessageRole {
  USER = 'user',
  MODEL = 'model',
  SYSTEM = 'system'
}

export interface Attachment {
  type: 'image' | 'video' | 'file' | 'audio';
  url: string;
  mimeType: string;
  data?: string; // base64
  name?: string;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: number;
  attachments?: Attachment[];
  thinking?: string;
  isGenerating?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: number;
}

export type AppMode = 'standard' | 'expert';

export enum GeneratorType {
  IMAGE = 'image',
  VIDEO = 'video',
  AUDIO = 'audio'
}
