const axios = require('axios');
const { BaseProvider } = require('./BaseProvider');

class DeepseekProvider extends BaseProvider {
    getChatParams(chatOption) {
        const general = typeof chatOption.payload === 'string' ? JSON.parse(chatOption.payload).general : chatOption.payload.general || {};
        return {
            temperature: general.temperature ?? 0.7,
            maxOutputTokens: general.maxResponseTokens ?? 1000,
        };
    }

    async chat({ modelName, configuration, prompt, systemMessage, chatOption, conversationProfilePreview }) {
        const apiKey = configuration.apiKey;
        if (!apiKey) throw new Error('Deepseek API Key is missing in configuration');

        const effectiveModel = (modelName && modelName.startsWith('deepseek-'))
            ? modelName
            : 'deepseek-chat';

        const params = this.getChatParams(chatOption);
        const combinedSystemMessage = this.getCombinedSystemMessage(systemMessage, conversationProfilePreview);

        const messages = [];
        if (combinedSystemMessage) {
            messages.push({ role: 'system', content: combinedSystemMessage });
        }
        messages.push({ role: 'user', content: prompt });

        const requestBody = {
            model: effectiveModel,
            messages: messages,
            temperature: params.temperature,
            max_tokens: params.maxOutputTokens,
        };

        let response;
        try {
            response = await axios.post('https://api.deepseek.com/v1/chat/completions', requestBody, {
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json'
                }
            });
        } catch (err) {
            const msg = err.response?.data?.error?.message || err.response?.data?.message || err.message;
            const details = err.response?.data ? JSON.stringify(err.response.data) : '';
            throw new Error(`Deepseek API error: ${msg}${details ? ` (${details})` : ''}`);
        }

        const data = response.data;
        const choice = data.choices[0];
        const text = choice?.message?.content ?? '';

        return {
            content: String(text),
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
