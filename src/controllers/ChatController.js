const aiChatService = require('../services/aiChatService');
const Chat = require('../models/Chat');
const AiProvider = require('../models/AiProvider');
const ChatOption = require('../models/ChatOption');
const { profileToMarkdown } = require('../utils/profileToMarkdown');

function parseSetup(setupStr) {
  if (!setupStr || typeof setupStr !== 'string') return {};
  try {
    return JSON.parse(setupStr);
  } catch {
    return {};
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
    isEnabled: doc.isEnabled !== false,
    builtIn: doc.builtIn === true,
    payload: typeof payload === 'string' ? payload : JSON.stringify(payload),
    preview,
    updatedAt: doc.updatedAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

function buildConversationProfileJson(doc) {
  const payload = doc.payload || '{}';
  let payloadParsed = {};
  try {
    payloadParsed = typeof payload === 'string' ? JSON.parse(payload) : payload;
  } catch {}
  const preview = profileToMarkdown(payloadParsed);
  return {
    conversationProfileId: doc._id?.toString?.() ?? doc.id,
    name: doc.name,
    description: doc.description ?? '',
    isEnabled: doc.isEnabled !== false,
    builtIn: doc.builtIn === true,
    payload: typeof payload === 'string' ? payload : JSON.stringify(payload),
    preview,
    updatedAt: doc.updatedAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

async function findMatchingChatOption(providerName) {
  const options = await ChatOption.find({ isEnabled: true, builtIn: true });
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
    const { prompt, chatId, chatSessionId, messageId } = req.body;

    if (!prompt) {
      return res.error('ValidationError', 'Prompt is required', 400);
    }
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
      let chatOption = {};
      let conversationProfilePreview = '';

      if (setup.chatOption) {
        try {
          chatOption = typeof setup.chatOption === 'string' ? JSON.parse(setup.chatOption) : setup.chatOption;
        } catch {}
      }
      if (setup.conversationProfile) {
        try {
          const cp = typeof setup.conversationProfile === 'string' ? JSON.parse(setup.conversationProfile) : setup.conversationProfile;
          conversationProfilePreview = cp.preview || '';
        } catch {}
      }

      const chatOptionPreview = chatOption?.preview || '';
      const combinedPreview = [chatOptionPreview, conversationProfilePreview].filter(Boolean).join('\n\n');

      const response = await aiChatService.chatAsync({
        aiProviderId: providerId || 'gemini',
        modelId: modelId || undefined,
        prompt,
        chatSessionId,
        userId,
        messageId,
        chatOption,
        conversationProfilePreview: combinedPreview,
      });

      res.success(response);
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
        let setup = { chatOptionId: null, conversationProfileId: null, providerId: null, modelId: null, chatOption: null, conversationProfile: null };
        if (providerId) {
          const aiProvider = await AiProvider.findById(providerId);
          const providerName = aiProvider?.provider;
          if (providerName) {
            const matchingOption = await findMatchingChatOption(providerName);
            if (matchingOption) {
              const chatOptionJson = buildChatOptionJson(matchingOption);
              setup = {
                chatOptionId: matchingOption._id?.toString?.() ?? matchingOption.id,
                conversationProfileId: null,
                providerId: providerId,
                modelId: null,
                chatOption: JSON.stringify(chatOptionJson),
                conversationProfile: null,
              };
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
    const { setup: setupBody, chatOptionId, conversationProfileId, providerId, modelId, chatOption, conversationProfile } = req.body;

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
      if (chatOptionId !== undefined) setup.chatOptionId = chatOptionId;
      if (conversationProfileId !== undefined) setup.conversationProfileId = conversationProfileId;
      if (providerId !== undefined) {
        setup.providerId = providerId;
        if ((!setup.chatOptionId || setup.chatOptionId === '') && providerId) {
          const aiProvider = await AiProvider.findById(providerId);
          const providerName = aiProvider?.provider;
          if (providerName) {
            const matchingOption = await findMatchingChatOption(providerName);
            if (matchingOption) {
              const chatOptionJson = buildChatOptionJson(matchingOption);
              setup.chatOptionId = matchingOption._id?.toString?.() ?? matchingOption.id;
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
      if (conversationProfile !== undefined) {
        const cp = typeof conversationProfile === 'string' ? (() => { try { return JSON.parse(conversationProfile); } catch { return {}; } })() : (conversationProfile ?? {});
        if (cp.payload && !cp.preview) {
          try {
            const payloadParsed = typeof cp.payload === 'string' ? JSON.parse(cp.payload) : cp.payload;
            cp.preview = profileToMarkdown(payloadParsed);
          } catch {}
        }
        cp.updatedAt = new Date().toISOString();
        setup.conversationProfile = JSON.stringify(cp);
      }

      const updated = await Chat.findByIdAndUpdate(id, { setup: JSON.stringify(setup) }, { returnDocument: 'after' });
      res.success(updated);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = new ChatController();
