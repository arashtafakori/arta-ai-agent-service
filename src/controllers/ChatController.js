const aiChatService = require('../services/aiChatService');
const Chat = require('../models/Chat');
const AiProvider = require('../models/AiProvider');
const ChatOption = require('../models/ChatOption');
const ChatConversation = require('../models/ChatConversation');
const Action = require('../models/Action');
const { profileToMarkdown } = require('../utils/profileToMarkdown');
const { resolveInRefPromptParts } = require('../utils/inRefPromptResolver');
const apiRequestExecutionService = require('../services/apiRequestExecutionService');

function parseSetup(setupStr) {
  if (!setupStr || typeof setupStr !== 'string') return {};
  try {
    return JSON.parse(setupStr);
  } catch {
    return {};
  }
}

function parseActionNodeIdFromChatMode(chatMode) {
  const text = String(chatMode || '').trim();
  if (!text.toLowerCase().startsWith('action_run_')) return null;
  const nodeId = text.slice('action_run_'.length).trim();
  return nodeId || null;
}

function escapeRegExp(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findNodeById(actionSetup, nodeId) {
  if (!actionSetup || !nodeId) return null;
  const rootElements = Array.isArray(actionSetup.elements)
    ? actionSetup.elements
    : (Array.isArray(actionSetup.nodes) ? actionSetup.nodes : []);

  function walk(node) {
    if (!node || typeof node !== 'object') return null;
    if (String(node.id || '') === String(nodeId)) return node;
    const children = Array.isArray(node.nodes)
      ? node.nodes
      : (Array.isArray(node.children) ? node.children : []);
    for (const child of children) {
      const found = walk(child);
      if (found) return found;
    }
    return null;
  }

  for (const root of rootElements) {
    const found = walk(root);
    if (found) return found;
  }
  return null;
}

function parseParameterResponseValuesSection(content, outRefEntries = []) {
  const text = String(content || '');
  if (!text.trim() || !Array.isArray(outRefEntries) || outRefEntries.length === 0) {
    return {};
  }

  const sectionMatch = text.match(/##\s*Parameter Response Values\s*([\s\S]*)$/i);
  if (!sectionMatch) return {};
  const rawSectionBody = String(sectionMatch[1] || '').trim();
  if (!rawSectionBody) return {};

  let parsed = null;
  try {
    parsed = JSON.parse(rawSectionBody);
  } catch {
    const firstBrace = rawSectionBody.indexOf('{');
    const lastBrace = rawSectionBody.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      const candidate = rawSectionBody.slice(firstBrace, lastBrace + 1);
      try {
        parsed = JSON.parse(candidate);
      } catch {
        parsed = null;
      }
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {};
  }

  const byKey = new Map();
  for (const [key, value] of Object.entries(parsed)) {
    byKey.set(String(key || '').trim().toLowerCase(), value);
  }

  const result = {};
  for (const entry of outRefEntries) {
    const parameterName = String(entry?.parameterName || '').trim();
    if (!parameterName) continue;
    const internalBinding = String(entry?.internalBinding || '').trim();
    const internalKey = internalBinding.toLowerCase();
    const parameterKey = parameterName.toLowerCase();
    if (internalKey && byKey.has(internalKey)) {
      result[parameterName] = byKey.get(internalKey);
      continue;
    }
    if (byKey.has(parameterKey)) {
      result[parameterName] = byKey.get(parameterKey);
    }
  }

  return result;
}

async function resolveActionSetupFallback({ explicitActionSetup, setupFromChat, chatMode, hostNodeId }) {
  if (explicitActionSetup) return explicitActionSetup;
  if (setupFromChat) return setupFromChat;
  const nodeId = hostNodeId || parseActionNodeIdFromChatMode(chatMode);
  if (!nodeId) return null;
  const regex = new RegExp(`"id"\\s*:\\s*"${escapeRegExp(nodeId)}"`);
  const action = await Action.findOne({ setup: { $regex: regex } }).select({ setup: 1 });
  if (!action?.setup) return null;
  return parseSetup(action.setup);
}

/** Derive chatOptionId from setup.chatOption (chatOption has chatOptionId). */
function getSetupChatOptionId(setup) {
  const co = setup?.chatOption;
  if (!co) return null;
  try {
    const parsed = typeof co === 'string' ? JSON.parse(co) : co;
    return parsed?.chatOptionId ?? parsed?.id ?? null;
  } catch {
    return null;
  }
}

/** Derive chatConversationId from setup.chatConversation (chatConversation has chatConversationId). */
function getSetupChatConversationId(setup) {
  const cp = setup?.chatConversation;
  if (!cp) return null;
  try {
    const parsed = typeof cp === 'string' ? JSON.parse(cp) : cp;
    return parsed?.chatConversationId ?? parsed?.id ?? null;
  } catch {
    return null;
  }
}

function buildChatOptionJson(doc) {
  const payload = doc.payload || '{}';
  let payloadParsed = {};
  try {
    payloadParsed = typeof payload === 'string' ? JSON.parse(payload) : payload;
  } catch {}
  const preview = profileToMarkdown(payloadParsed);
  return {
    chatOptionId: doc._id?.toString?.() ?? doc.id,
    name: doc.name,
    description: doc.description ?? '',
    enabled: doc.enabled !== false,
    builtIn: doc.builtIn === true,
    payload: typeof payload === 'string' ? payload : JSON.stringify(payload),
    preview,
    updatedAt: doc.updatedAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

function buildChatConversationJson(doc) {
  const payload = doc.payload || '{}';
  let payloadParsed = {};
  try {
    payloadParsed = typeof payload === 'string' ? JSON.parse(payload) : payload;
  } catch {}
  const preview = profileToMarkdown(payloadParsed);
  return {
    chatConversationId: doc._id?.toString?.() ?? doc.id,
    name: doc.name,
    description: doc.description ?? '',
    enabled: doc.enabled !== false,
    builtIn: doc.builtIn === true,
    payload: typeof payload === 'string' ? payload : JSON.stringify(payload),
    preview,
    updatedAt: doc.updatedAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

async function findMatchingChatOption(providerName) {
  const options = await ChatOption.find({ enabled: true, builtIn: true });
  for (const opt of options) {
    const payload = opt.payload || '{}';
    let parsed = {};
    try {
      parsed = typeof payload === 'string' ? JSON.parse(payload) : payload;
    } catch { continue; }
    const arr = parsed['ai-provider'];
    if (Array.isArray(arr) && arr.some((p) => String(p).toLowerCase() === String(providerName).toLowerCase())) {
      return opt;
    }
  }
  return null;
}

class ChatController {
  async getConfiguration(req, res) {
    const { agentId } = req.params;
    try {
      const provider = await AiProvider.findById(agentId);
      if (!provider) return res.error('NotFound', 'AI provider not found', 404);
      res.success({ configuration: provider.configuration ?? '' });
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async chat(req, res) {
    const { prompt, chatId, chatSessionId, messageId, actionSetup: actionSetupPayload, actionNodeId, actionNodePath } = req.body;
    if (!chatId) {
      return res.error('ValidationError', 'Chat ID is required', 400);
    }

    try {
      const userId = req.user?.id || 'default-user';
      const chat = await Chat.findById(chatId);
      if (!chat) return res.error('NotFound', 'Chat not found', 404);

      const setup = parseSetup(chat.setup);
      const providerId = setup.providerId;
      const modelId = setup.modelId;
      const hostNodeId = actionNodeId ?? setup.actionNodeId ?? parseActionNodeIdFromChatMode(chat.chatMode);
      const explicitActionSetup = actionSetupPayload && typeof actionSetupPayload === 'object'
        ? actionSetupPayload
        : (typeof actionSetupPayload === 'string' ? parseSetup(actionSetupPayload) : null);
      const actionSetup = await resolveActionSetupFallback({
        explicitActionSetup: actionSetupPayload,
        setupFromChat: setup.actionSetup ?? setup.workflowSetup ?? setup.action?.setup ?? setup.setup ?? null,
        chatMode: chat.chatMode,
        hostNodeId,
      });

      const hostNode = findNodeById(actionSetup, hostNodeId);
      const functionality = String(hostNode?.functionality || '').toLowerCase();
      const isApiRequestNode = functionality === 'api_request';
      if (!isApiRequestNode && !prompt) {
        return res.error('ValidationError', 'Prompt is required', 400);
      }

      if (isApiRequestNode) {
        if (!explicitActionSetup || !findNodeById(explicitActionSetup, hostNodeId)) {
          return res.error(
            'ValidationError',
            'Api Request run requires actionSetup from frontend node properties',
            400
          );
        }
        const response = await apiRequestExecutionService.run({
          actionSetup: explicitActionSetup,
          hostNodeId,
          hostNodePath: actionNodePath ?? setup.actionNodePath ?? null,
          chatSessionId,
          userId,
          messageId,
        });
        return res.success(response);
      }

      const resolvedPromptParts = resolveInRefPromptParts(prompt, {
        actionSetup,
        hostNodeId,
        hostNodePath: actionNodePath ?? setup.actionNodePath ?? null,
      });
      let chatOption = {};
      let chatConversationPreview = '';

      if (setup.chatOption) {
        try {
          chatOption = typeof setup.chatOption === 'string' ? JSON.parse(setup.chatOption) : setup.chatOption;
        } catch {}
      }
      if (setup.chatConversation) {
        try {
          const cp = typeof setup.chatConversation === 'string' ? JSON.parse(setup.chatConversation) : setup.chatConversation;
          chatConversationPreview = cp.preview || '';
        } catch {}
      }

      const response = await aiChatService.chatAsync({
        aiProviderId: providerId || 'gemini',
        modelId: modelId || undefined,
        prompt: resolvedPromptParts.userContent,
        systemMessage: resolvedPromptParts.systemContent,
        chatSessionId,
        userId,
        messageId,
        chatOption,
        chatConversationPreview,
      });

      const parameterResponseValues = parseParameterResponseValuesSection(
        response.content,
        resolvedPromptParts.outRefEntries || []
      );

      res.success({
        ...response,
        parameterResponseValues,
      });
    } catch (error) {
      res.error('ChatError', error.message, 500);
    }
  }

  async getOrCreateChat(req, res) {
    const { chatMode, providerId } = req.query;
    const userId = req.user?.id || 'default-user';

    try {
      let chat = await Chat.findOne({ userId, chatMode });
      if (!chat) {
        let setup = { providerId: null, modelId: null, chatOption: null, chatConversation: null };
        if (providerId) {
          const aiProvider = await AiProvider.findById(providerId);
          const providerName = aiProvider?.provider;
          if (providerName) {
            const matchingOption = await findMatchingChatOption(providerName);
            if (matchingOption) {
              const chatOptionJson = buildChatOptionJson(matchingOption);
              setup.chatOption = JSON.stringify(chatOptionJson);
            }
          }
          setup.providerId = providerId;
        }
        chat = await Chat.create({ userId, chatMode, setup: JSON.stringify(setup) });
      }
      res.success(chat);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async updateChat(req, res) {
    const { id } = req.params;
    const { setup: setupBody, chatOptionId, chatConversationId, providerId, modelId, chatOption, chatConversation } = req.body;

    try {
      const chat = await Chat.findById(id);
      if (!chat) return res.error('NotFound', 'Chat not found', 404);

      let setup = parseSetup(chat.setup);
      if (setupBody && typeof setupBody === 'object') {
        setup = { ...setup, ...setupBody };
      }
      if (setupBody && typeof setupBody === 'string') {
        try {
          setup = { ...setup, ...JSON.parse(setupBody) };
        } catch {}
      }
      // Handle chatOptionId: clear when null, fetch-and-populate when id without chatOption
      if (chatOptionId !== undefined) {
        if (chatOptionId == null || chatOptionId === '') {
          setup.chatOption = null;
        } else if (chatOption === undefined) {
          const doc = await ChatOption.findById(chatOptionId);
          if (doc) {
            setup.chatOption = JSON.stringify(buildChatOptionJson(doc));
          }
        }
      }
      // Handle chatConversationId: clear when null, fetch-and-populate when id without chatConversation
      if (chatConversationId !== undefined) {
        if (chatConversationId == null || chatConversationId === '') {
          setup.chatConversation = null;
        } else if (chatConversation === undefined) {
          const doc = await ChatConversation.findById(chatConversationId);
          if (doc) {
            setup.chatConversation = JSON.stringify(buildChatConversationJson(doc));
          }
        }
      }
      if (providerId !== undefined) {
        setup.providerId = providerId;
        const currentOptionId = getSetupChatOptionId(setup);
        if ((!currentOptionId || currentOptionId === '') && providerId) {
          const aiProvider = await AiProvider.findById(providerId);
          const providerName = aiProvider?.provider;
          if (providerName) {
            const matchingOption = await findMatchingChatOption(providerName);
            if (matchingOption) {
              const chatOptionJson = buildChatOptionJson(matchingOption);
              setup.chatOption = JSON.stringify(chatOptionJson);
            }
          }
        }
      }
      if (modelId !== undefined) setup.modelId = modelId;
      if (chatOption !== undefined) {
        const co = typeof chatOption === 'string' ? (() => { try { return JSON.parse(chatOption); } catch { return {}; } })() : (chatOption ?? {});
        if (co.payload && !co.preview) {
          try {
            const payloadParsed = typeof co.payload === 'string' ? JSON.parse(co.payload) : co.payload;
            co.preview = profileToMarkdown(payloadParsed);
          } catch {}
        }
        co.updatedAt = new Date().toISOString();
        setup.chatOption = JSON.stringify(co);
      }
      if (chatConversation !== undefined) {
        const cp = typeof chatConversation === 'string' ? (() => { try { return JSON.parse(chatConversation); } catch { return {}; } })() : (chatConversation ?? {});
        if (cp.payload && !cp.preview) {
          try {
            const payloadParsed = typeof cp.payload === 'string' ? JSON.parse(cp.payload) : cp.payload;
            cp.preview = profileToMarkdown(payloadParsed);
          } catch {}
        }
        cp.updatedAt = new Date().toISOString();
        setup.chatConversation = JSON.stringify(cp);
      }

      // Do not persist chatOptionId/chatConversationId - derive from chatOption/chatConversation
      delete setup.chatOptionId;
      delete setup.chatConversationId;

      const updated = await Chat.findByIdAndUpdate(id, { setup: JSON.stringify(setup) }, { returnDocument: 'after' });
      res.success(updated);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = new ChatController();
