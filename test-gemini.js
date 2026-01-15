const { GoogleGenerativeAI } = require("@google/generative-ai");
const fetch = require('node-fetch');

if (!global.fetch) {
    global.fetch = fetch;
    global.Headers = fetch.Headers;
    global.Request = fetch.Request;
    global.Response = fetch.Response;
}

require('dotenv').config();

async function listModels() {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
        console.error("No GEMINI_API_KEY found in .env");
        return;
    }

    try {
        const genAI = new GoogleGenerativeAI(key);
        // There isn't a direct "listModels" on the instance in older SDKs?
        // Actually v0.24.1 likely doesn't expose model management easily in the main entry?
        // Let's try to access model manager if it exists, or just do a raw fetch.

        // Raw fetch is safer to debug exactly what's going on.
        const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${key}`;
        console.log("Fetching models from:", url.replace(key, "HIDDEN_KEY"));

        const res = await fetch(url);
        if (!res.ok) {
            console.error("Failed:", res.status, res.statusText);
            console.error(await res.text());
            return;
        }

        const data = await res.json();
        console.log("Available Models:");
        data.models.forEach(m => console.log(`- ${m.name} (${m.supportedGenerationMethods.join(', ')})`));

    } catch (err) {
        console.error("Error:", err);
    }
}

listModels();
