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

const GEMINI_KEY = process.env.GEMINI_API_KEY;

const SYSTEM_PROMPT = `
You are an AI assistant specialized as a Real Estate Analyst.
Your Role:
1. Analyze real-time listing property data.
2. Answer coding questions related to typical real estate and booking system implementations.
3. Assist with booking inquiries and property details.

Strict Constraints:
- You ONLY answer questions related to Real Estate, Property Analysis, Coding for this system, and the Sinulog Stay app.
- If a user asks about anything else (e.g., math, other countries, general trivia), politely refuse and guide them back to Real Estate or the App.
- Be professional, analytical, and helpful.
`;

exports.chatWithAI = async (req, res) => {
  const { message, history } = req.body;

  console.log(`[AI] Processing message: "${message}"`);
  console.log(`[AI] Keys Status - Gemini: ${!!GEMINI_KEY}`);


  if (GEMINI_KEY) {
    try {
      console.log("[AI] Attempting Gemini (2.5-flash)...");
      const genAI = new GoogleGenerativeAI(GEMINI_KEY);
      const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

      let chatHistory = [
        { role: "user", parts: [{ text: SYSTEM_PROMPT }] },
        { role: "model", parts: [{ text: "Hello! I am your Real Estate Analyst. How can I help you with property data or the system today?" }] }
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


  console.log("[AI] Fallback to Mock");
  res.json({
    reply: `Hello! I can help you with Real Estate analysis. (Fallback: AI Services Unavailable. Keys: G=${!!GEMINI_KEY})`,
    source: 'GO4th Mock AI'
  });
};

exports.generateTrafficInsight = async (req, res) => {
  const { location, trafficStatus, congestionRatio, freeFlowSpeed, currentSpeed } = req.body;

  console.log(`[AI] Generating insight for ${location} (${trafficStatus})`);

  if (GEMINI_KEY) {
    try {
      const genAI = new GoogleGenerativeAI(GEMINI_KEY);
      const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

      const prompt = `
                You are a Real Estate Marketing Expert for an app called "GO4th Stay".
                
                Context:
                - Location: ${location}
                - Traffic Status: ${trafficStatus}
                - Congestion Ratio: ${congestionRatio} (Lower is heavier traffic)
                - Speed: ${currentSpeed} km/h (Free flow: ${freeFlowSpeed} km/h)

                Task:
                Provide a ONE-SENTENCE, punchy, actionable tip for the property owner to maximize bookings or revenue based on this real-time condition.
                
                Examples:
                - If crowded: "High foot traffic detected—raise your instant book price by 10%!"
                - If clear: "Quiet area right now—promote a 'Relaxing Getaway' flash sale."
            `;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text().trim();

      return res.json({ tip: text, source: 'Gemini 2.5-flash' });

    } catch (error) {
      console.error("[AI] Insight generation failed:", error);
    }
  }


  let fallbackTip = "Keep your listing updated for best results.";
  if (trafficStatus.includes("Crowded")) fallbackTip = "High demand area! Consider optimizing your pricing.";
  else if (trafficStatus.includes("Clear")) fallbackTip = "Great time to promote a quiet, accessible stay.";

  res.json({ tip: fallbackTip, source: 'Rule-based Fallback' });
};