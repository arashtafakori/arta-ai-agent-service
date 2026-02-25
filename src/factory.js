const { GeminiProvider } = require('./providers/GeminiProvider');
const { DeepseekProvider } = require('./providers/DeepseekProvider');

class ProviderFactory {
    static create(providerName) {
        const name = providerName.toLowerCase();
        if (name.includes('gemini')) {
            return new GeminiProvider();
        } else if (name.includes('deepseek')) {
            return new DeepseekProvider();
        }
        
        throw new Error(`Provider ${providerName} not supported yet in Node.js service`);
    }
}

module.exports = { ProviderFactory };
