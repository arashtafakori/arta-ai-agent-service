const { GoogleGenerativeAI } = require('@google/generative-ai');
const { BaseProvider } = require('./BaseProvider');

class GeminiProvider extends BaseProvider {
    getChatParams(chatOption) {
        const general = typeof chatOption.payload === 'string' ? JSON.parse(chatOption.payload).general : chatOption.payload.general || {};
        return {
            temperature: general.temperature ?? 0.7,
            maxOutputTokens: general.maxResponseTokens ?? 1000,
        };
    }

    async chat({ modelName, configuration, prompt, systemMessage, chatOption, conversationProfilePreview }) {
        const apiKey = configuration.apiKey;
        if (!apiKey) throw new Error('Gemini API Key is missing in configuration');

        const genAI = new GoogleGenerativeAI(apiKey);
        
        // modelName should be the full version e.g. "models/gemini-1.5-pro"
        const modelId = modelName.startsWith('models/') ? modelName : `models/${modelName}`;
        
        const params = this.getChatParams(chatOption);
        const combinedSystemMessage = this.getCombinedSystemMessage(systemMessage, conversationProfilePreview);
        
        const model = genAI.getGenerativeModel({ 
            model: modelId,
            systemInstruction: combinedSystemMessage
        });

        const generationConfig = {
            temperature: params.temperature,
            maxOutputTokens: params.maxOutputTokens,
        };

        const result = await model.generateContent({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig,
        });

        const response = await result.response;
        const text = response.text();

        // Extract token usage if available
        const usageMetadata = response.usageMetadata || {};

        return {
            content: text,
            type: 'Text',
            inputTokens: usageMetadata.promptTokenCount,
            outputTokens: usageMetadata.candidatesTokenCount,
            totalTokens: usageMetadata.totalTokenCount,
            rawResponse: JSON.stringify(response),
            rawRequest: JSON.stringify({ model: modelId, prompt, generationConfig, systemInstruction: systemMessage })
        };
    }
}

module.exports = { GeminiProvider };
