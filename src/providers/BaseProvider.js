class BaseProvider {
    async chat({ modelName, configuration, prompt, systemMessage, chatOption, conversationProfilePreview }) {
        throw new Error('Chat method not implemented');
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
