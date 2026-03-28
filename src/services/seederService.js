const fs = require('fs').promises;
const path = require('path');
const AiProvider = require('../models/AiProvider');
const ChatOption = require('../models/ChatOption');
const ChatConversation = require('../models/ChatConversation');
const ActionCategory = require('../models/ActionCategory');
const Action = require('../models/Action');
const ApiService = require('../models/ApiService');
const ApiEndpoint = require('../models/ApiEndpoint');
const { normalizeActionSetupParameterDataTypes } = require('../utils/normalizeActionSetupParameterDataTypes');

class SeederService {
  async seed(profileName = 'default') {
    const assetsPath = path.join(__dirname, '../../public/assets');

    await this.seedAiProviders(assetsPath, profileName);
    await this.seedChatOptions(assetsPath, profileName);
    await this.seedChatConversations(assetsPath, profileName);
    await this.seedActions(assetsPath, profileName);
    await this.seedApiEndpointServices(assetsPath, profileName);
  }

  async seedAiProviders(assetsPath, profileName) {
    const dirPath = path.join(assetsPath, 'ai-providers');
    try {
      const files = await fs.readdir(dirPath);
      console.log(`Found ${files.length} potential AI provider files.`);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        const data = await fs.readFile(path.join(dirPath, file), 'utf8');
        const item = JSON.parse(data);

        const existing = await AiProvider.findOne({ name: item.name });
        if (!existing) {
          await AiProvider.create({
            provider: item.provider,
            name: item.name,
            configuration: JSON.stringify(item.configuration),
            enabled: item.enabled,
            order: item.order
          });
          console.log(`Seeded AI Provider: ${item.name}`);
        } else {
          console.log(`Skipped existing AI Provider: ${item.name}`);
        }
      }
    } catch (err) {
      console.error('AI Provider seeding error:', err.message);
    }
  }

  async seedChatOptions(assetsPath, profileName) {
    const dirPath = path.join(assetsPath, 'chat-options');
    try {
      const files = await fs.readdir(dirPath);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        const raw = await fs.readFile(path.join(dirPath, file), 'utf8');
        const json = JSON.parse(raw);

        const existing = await ChatOption.findOne({ name: json.name });
        if (!existing) {
          const { name, enabled, description, builtIn, ...payload } = json;
          await ChatOption.create({
            name: name || `ChatOption ${Date.now()}`,
            enabled: enabled !== false,
            description,
            builtIn: !!builtIn,
            payload: JSON.stringify(payload),
          });
          console.log(`Seeded Chat Option: ${json.name}`);
        } else {
          console.log(`Skipped existing Chat Option: ${json.name}`);
        }
      }
    } catch (err) {
      console.error('Chat Options seeding error:', err.message);
    }
  }

  async seedChatConversations(assetsPath, profileName) {
    const dirPath = path.join(assetsPath, 'chat-conversations');
    try {
      const files = await fs.readdir(dirPath);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        const raw = await fs.readFile(path.join(dirPath, file), 'utf8');
        const json = JSON.parse(raw);

        const existing = await ChatConversation.findOne({ name: json.name });
        if (!existing) {
          const { name, enabled, description, ...payload } = json;
          await ChatConversation.create({
            name: name || `Profile ${Date.now()}`,
            enabled: enabled !== false,
            description,
            payload: JSON.stringify(payload),
          });
          console.log(`Seeded Chat Conversation: ${json.name}`);
        } else {
          console.log(`Skipped existing Chat Conversation: ${json.name}`);
        }
      }
    } catch (err) {
      console.error('Chat Conversations seeding error:', err.message);
    }
  }

  async seedActions(assetsPath, profileName) {
    const actionsDir = path.join(assetsPath, 'actions');
    try {
      const files = await fs.readdir(actionsDir);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        const raw = await fs.readFile(path.join(actionsDir, file), 'utf8');
        const json = JSON.parse(raw);

        const categoryData = json['action-category'] || json;
        const categoryName = (categoryData.name || json.name || categoryData.title || 'Default').toString().trim();

        let category = await ActionCategory.findOne({ name: categoryName });
        if (!category) {
          category = await ActionCategory.create({
            name: categoryName,
            description: categoryData.description || json.description,
            builtIn: categoryData.builtIn || json.builtIn || false
          });
          console.log(`Created Action Category: ${categoryName}`);
        }

        const actions = json.actions || json.objects || (json.setup ? [json.setup] : []);
        for (const actionSeed of actions) {
          const actionName = actionSeed.name || 'Default';
          const existingAction = await Action.findOne({ name: actionName, actionCategoryId: category._id });

          let elements = actionSeed.nodes || actionSeed.objects || actionSeed.setup?.elements || [];
          elements = Array.isArray(elements) ? elements : (elements != null ? [elements] : []);
          const layouts = actionSeed.layouts || actionSeed.setup?.layouts || {};
          const propertiesArray = actionSeed.properties || actionSeed.setup?.properties || [];
          if (Array.isArray(elements) && elements.length > 0 && Array.isArray(propertiesArray) && propertiesArray.length > 0) {
            const propsById = {};
            for (const p of propertiesArray) {
              if (p && (p.id || p.Id)) {
                const id = (p.id || p.Id).toString();
                const { id: _, Id: __, ...def } = p;
                propsById[id] = def;
              }
            }
            elements = JSON.parse(JSON.stringify(elements));
            const root = elements[0];
            if (root && root.type === 'workflow_node') {
              const refs = root.properties;
              if (Array.isArray(refs) && refs.length > 0) {
                const merged = {};
                for (const ref of refs) {
                  const id = (ref && ref.toString()) || ref;
                  if (propsById[id]) Object.assign(merged, propsById[id]);
                }
                root.properties = merged;
              }
            }
          }

          const actionPayload = {
            builtIn: actionSeed.builtIn ?? category.builtIn ?? true,
            setup: JSON.stringify(
              normalizeActionSetupParameterDataTypes({ elements, layouts })
            )
          };

          if (!existingAction) {
            await Action.create({
              actionCategoryId: category._id,
              name: actionName,
              ...actionPayload
            });
            console.log(`Seeded Action: ${actionName} in category ${categoryName}`);
          } else {
            await Action.findByIdAndUpdate(existingAction._id, actionPayload, { returnDocument: 'after' });
            console.log(`Updated existing Action: ${actionName} in category ${categoryName}`);
          }
        }
      }
    } catch (err) {
      console.error('Actions seeding error:', err.message);
    }
  }

  async seedApiEndpointServices(assetsPath, profileName) {
    const dirPath = path.join(assetsPath, 'api-endpoint-services');
    try {
      let files;
      try {
        files = await fs.readdir(dirPath);
      } catch (dirErr) {
        if (dirErr.code === 'ENOENT') return;
        throw dirErr;
      }
      if (files.length === 0) return;

      let category = await ActionCategory.findOne({ name: 'API Services' });
      if (!category) {
        category = await ActionCategory.create({
          name: 'API Services',
          description: 'Built-in API services for Chronicle, Identity, Media, Talkingo, etc.',
          builtIn: true
        });
        console.log('Created Action Category: API Services');
      }

      let action = await Action.findOne({ name: 'Built-in Services', actionCategoryId: category._id });
      if (!action) {
        action = await Action.create({
          actionCategoryId: category._id,
          name: 'Built-in Services',
          builtIn: true,
          setup: JSON.stringify({ elements: [], layouts: {} })
        });
        console.log('Created Action: Built-in Services');
      }

      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        const raw = await fs.readFile(path.join(dirPath, file), 'utf8');
        const json = JSON.parse(raw);

        const serviceName = json.name || file.replace('.json', '');
        let apiService = await ApiService.findOne({ name: serviceName, actionId: action._id });
        if (!apiService) {
          apiService = await ApiService.create({
            actionId: action._id,
            name: serviceName,
            description: json.description || '',
            baseUrl: json.baseUrl || ''
          });
          console.log(`Seeded API Service: ${serviceName}`);
        } else {
          console.log(`Skipped existing API Service: ${serviceName}`);
        }

        const endpoints = json['api-endpoints'] || [];
        for (const ep of endpoints) {
          const epName = ep.name || 'unnamed';
          const existing = await ApiEndpoint.findOne({ apiServiceId: apiService._id, name: epName });
          if (!existing) {
            await ApiEndpoint.create({
              apiServiceId: apiService._id,
              name: epName,
              description: ep.description || '',
              type: ep.type || 'REST',
              definition: typeof ep.definition === 'string' ? ep.definition : JSON.stringify(ep.definition || {})
            });
            console.log(`  Seeded API Endpoint: ${epName}`);
          }
        }
      }
    } catch (err) {
      console.error('API Endpoint Services seeding error:', err.message);
    }
  }
}

module.exports = new SeederService();
