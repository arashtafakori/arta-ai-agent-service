class BaseProvider {
    async chat({ modelName, configuration, prompt, systemMessage, chatOption, conversationProfilePreview }) {
        throw new Error('Chat method not implemented');
    }

    // Helper to get parameters from chatOption or defaults
    getChatParams(chatOption) {
        const general = chatOption?.general || {};
        return {
            temperature: general.temperature ?? 0.7,
            maxOutputTokens: general.maxResponseTokens ?? 1000,
        };
    }

    getCombinedSystemMessage(systemMessage, conversationProfilePreview) {
        let combined = '';
        if (conversationProfilePreview) {
            combined += conversationProfilePreview + '\n\n';
        }
        if (systemMessage) {
            combined += systemMessage;
        }
        return combined || undefined;
    }
}

module.exports = { BaseProvider };
