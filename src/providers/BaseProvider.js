class BaseProvider {
    async chat({ modelName, configuration, prompt, systemMessage, chatOption, chatConversationPreview }) {
        throw new Error('Chat method not implemented');
    }

    getCombinedSystemMessage(systemMessage, chatConversationPreview) {
        let combined = '';
        if (chatConversationPreview) {
            combined += chatConversationPreview + '\n\n';
        }
        if (systemMessage) {
            combined += systemMessage;
        }
        return combined || undefined;
    }
}

module.exports = { BaseProvider };
