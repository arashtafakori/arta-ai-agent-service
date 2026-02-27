const fs = require('fs').promises;
const path = require('path');
const AiProvider = require('../models/AiProvider');
const ChatOption = require('../models/ChatOption');
const ConversationProfile = require('../models/ConversationProfile');
const ActionCategory = require('../models/ActionCategory');
const Action = require('../models/Action');

class SeederService {
  async seed(profileName = 'default') {
    const assetsPath = path.join(__dirname, '../../public/assets');

    await this.seedAiProviders(assetsPath, profileName);
    await this.seedChatOptions(assetsPath, profileName);
    await this.seedConversationProfiles(assetsPath, profileName);
    await this.seedActions(assetsPath, profileName);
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
            isEnabled: item.isEnabled,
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
            isEnabled: enabled !== false,
            description,
            builtIn: !!builtIn,
            payload: JSON.stringify(payload),
            profile: profileName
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

  async seedConversationProfiles(assetsPath, profileName) {
    const dirPath = path.join(assetsPath, 'conversation-profiles');
    try {
      const files = await fs.readdir(dirPath);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        const raw = await fs.readFile(path.join(dirPath, file), 'utf8');
        const json = JSON.parse(raw);

        const existing = await ConversationProfile.findOne({ name: json.name, profile: profileName });
        if (!existing) {
          const { name, enabled, description, ...payload } = json;
          await ConversationProfile.create({
            name: name || `Profile ${Date.now()}`,
            isEnabled: enabled !== false,
            description,
            payload: JSON.stringify(payload),
            profile: profileName
          });
          console.log(`Seeded Conversation Profile: ${json.name}`);
        } else {
          console.log(`Skipped existing Conversation Profile: ${json.name}`);
        }
      }
    } catch (err) {
      console.error('Conversation Profiles seeding error:', err.message);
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
          if (!existingAction) {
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
            await Action.create({
              actionCategoryId: category._id,
              name: actionName,
              builtIn: actionSeed.builtIn ?? category.builtIn ?? true,
              setup: JSON.stringify({ elements, layouts })
            });
            console.log(`Seeded Action: ${actionName} in category ${categoryName}`);
          } else {
            console.log(`Skipped existing Action: ${actionName} in category ${categoryName}`);
          }
        }
      }
    } catch (err) {
      console.error('Actions seeding error:', err.message);
    }
  }
}

module.exports = new SeederService();
