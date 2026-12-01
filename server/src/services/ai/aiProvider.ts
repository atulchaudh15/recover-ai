import { env, isAiConfigured } from '../../config/env.js';
import { logger } from '../../utils/logger.js';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tool_call_id?: string;
  name?: string;
}

export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface ChatCompletionResponse {
  content: string | null;
  toolCalls: ToolCall[];
  finishReason: string;
}

export interface AiProvider {
  chat(
    messages: ChatMessage[],
    tools?: ToolDefinition[],
    requestId?: string
  ): Promise<ChatCompletionResponse>;
  isConfigured(): boolean;
}

class OpenAiCompatibleProvider implements AiProvider {
  isConfigured(): boolean {
    return isAiConfigured();
  }

  async chat(
    messages: ChatMessage[],
    tools?: ToolDefinition[],
    requestId?: string
  ): Promise<ChatCompletionResponse> {
    if (!this.isConfigured()) {
      throw new Error('AI provider not configured');
    }

    const start = Date.now();
    const body: Record<string, unknown> = {
      model: env.AI_MODEL,
      messages: messages.map((m) => {
        if (m.role === 'tool') {
          return { role: 'tool', content: m.content, tool_call_id: m.tool_call_id };
        }
        return { role: m.role, content: m.content };
      }),
      temperature: 0.3,
    };

    if (tools && tools.length > 0) {
      body.tools = tools;
      body.tool_choice = 'auto';
    }

    const response = await fetch(`${env.AI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.AI_API_KEY}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60000),
    });

    if (!response.ok) {
      const errText = await response.text();
      logger.error('ai_provider_error', { status: response.status, requestId });
      throw new Error(`AI provider error: ${response.status} - ${errText.slice(0, 200)}`);
    }

    const data = (await response.json()) as {
      choices: Array<{
        message: {
          content: string | null;
          tool_calls?: ToolCall[];
        };
        finish_reason: string;
      }>;
    };

    const choice = data.choices[0];
    logger.timed('ai_chat_completion', start, 'success', {
      model: env.AI_MODEL,
      toolCalls: choice.message.tool_calls?.length || 0,
    }, requestId);

    return {
      content: choice.message.content,
      toolCalls: choice.message.tool_calls || [],
      finishReason: choice.finish_reason,
    };
  }
}

export const aiProvider: AiProvider = new OpenAiCompatibleProvider();
