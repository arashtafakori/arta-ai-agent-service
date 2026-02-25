const axios = require('axios');
const { BaseProvider } = require('./BaseProvider');

class DeepseekProvider extends BaseProvider {
    async chat({ modelName, configuration, prompt, systemMessage, chatOption, conversationProfilePreview }) {
        const apiKey = configuration.apiKey;
        if (!apiKey) throw new Error('Deepseek API Key is missing in configuration');

        const params = this.getChatParams(chatOption);
        const combinedSystemMessage = this.getCombinedSystemMessage(systemMessage, conversationProfilePreview);

        const messages = [];
        if (combinedSystemMessage) {
            messages.push({ role: 'system', content: combinedSystemMessage });
        }
        messages.push({ role: 'user', content: prompt });

        const requestBody = {
            model: modelName,
            messages: messages,
            temperature: params.temperature,
            max_tokens: params.maxOutputTokens,
        };

        const response = await axios.post('https://api.deepseek.com/v1/chat/completions', requestBody, {
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            }
        });

        const data = response.data;
        const choice = data.choices[0];
        const text = choice.message.content;

        return {
            content: text,
            type: 'Text',
            inputTokens: data.usage?.prompt_tokens,
            outputTokens: data.usage?.completion_tokens,
            totalTokens: data.usage?.total_tokens,
            rawResponse: JSON.stringify(data),
            rawRequest: JSON.stringify(requestBody)
        };
    }
}

module.exports = { DeepseekProvider };
