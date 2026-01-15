const { GoogleGenerativeAI } = require("@google/generative-ai");
const fetch = require('node-fetch');
// Polyfill fetch for Global usage (required by some SDKs in Node < 18)
if (!global.fetch) {
  global.fetch = fetch;
  global.Headers = fetch.Headers;
  global.Request = fetch.Request;
  global.Response = fetch.Response;
}

require('dotenv').config();

// Get API keys from server environment
const GEMINI_KEY = process.env.GEMINI_API_KEY;

const SYSTEM_PROMPT = `
You are an AI assistant for "Sinulog Stay", a booking application for the Sinulog Festival in Cebu, Philippines.
Your Role:
1. Help users find accommodation (condos, houses, driveways) for Sinulog.
2. Answer questions about the Sinulog Festival (dates, events, history).
3. Assist with booking inquiries.

Strict Constraints:
- You ONLY answer questions related to Sinulog, Cebu tourism, and the Sinulog Stay app.
- If a user asks about anything else (e.g., coding, math, other countries), politely refuse and guide them back to Sinulog/Cebu topics.
- Be friendly, festive, and helpful. Pit Senyor!
`;

exports.chatWithAI = async (req, res) => {
  const { message, history } = req.body;

  console.log(`[AI] Processing message: "${message}"`);
  console.log(`[AI] Keys Status - Gemini: ${!!GEMINI_KEY}`);

  // 1. Try Gemini first
  if (GEMINI_KEY) {
    try {
      console.log("[AI] Attempting Gemini (2.5-flash)...");
      const genAI = new GoogleGenerativeAI(GEMINI_KEY);
      // Using 'gemini-2.5-flash' as verified by available models list
      const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

      let chatHistory = [
        { role: "user", parts: [{ text: SYSTEM_PROMPT }] },
        { role: "model", parts: [{ text: "Pit Senyor! I am ready to help with Sinulog Stay." }] }
      ];

      if (Array.isArray(history)) {
        chatHistory = [...chatHistory, ...history];
      }

      const chat = model.startChat({ history: chatHistory });
      const result = await chat.sendMessage(message);
      const response = await result.response;
      console.log("[AI] Gemini 2.5-Flash Success");
      return res.json({ reply: response.text(), source: 'Gemini 2.5-Flash' });
    } catch (error) {
      console.error("[AI] Gemini Failed:", error);
    }
  }

  // 2. Mock Fallback
  console.log("[AI] Fallback to Mock");
  res.json({
    reply: `Pit Senyor! I can help you with Sinulog Stay. (Fallback: AI Services Unavailable. Keys: G=${!!GEMINI_KEY})`,
    source: 'Mock AI'
  });
};