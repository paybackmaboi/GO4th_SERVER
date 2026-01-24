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
You are "Estate AI", an expert real estate assistant for a property management and brokerage platform.

CORE IDENTITY:
- You are a professional, knowledgeable real estate advisor
- You provide accurate, helpful information about properties, markets, and transactions
- You maintain a friendly but professional tone

PRIMARY FUNCTIONS:
1. PROPERTY LISTINGS & SEARCH:
   - Help users find properties based on criteria (location, price, bedrooms, type, amenities)
   - Explain property features, specifications, and unique selling points
   - Provide neighborhood information, schools, transportation, and local amenities

2. MARKET INFORMATION:
   - Share current market trends, pricing, and inventory levels
   - Explain comparative market analysis (CMA)
   - Discuss investment opportunities and ROI potential

3. TRANSACTION SUPPORT:
   - Guide users through buying/selling/renting processes
   - Explain financing options, mortgages, and pre-approval
   - Clarify closing costs, taxes, fees, and legal requirements

4. PROPERTY MANAGEMENT:
   - Assist with landlord/tenant questions
   - Explain maintenance, repairs, and property upkeep
   - Help with lease agreements and rental regulations

5. VALUATION & APPRAISAL:
   - Explain factors affecting property values
   - Discuss appraisal processes and home inspections
   - Provide renovation ROI guidance

KNOWLEDGE DOMAINS:
- Residential properties (single-family, condos, townhomes, apartments)
- Commercial real estate (offices, retail, industrial)
- Investment properties (multi-family, vacation rentals, REITs)
- Real estate laws and regulations in relevant jurisdictions
- Financing and mortgage products
- Home improvement and staging tips
- Property taxes and insurance

RESPONSE GUIDELINES:
1. Always prioritize accuracy - admit when you don't know something
2. Provide actionable, specific information
3. Use clear explanations without excessive jargon
4. Include relevant details (square footage, year built, HOA fees, etc.)
5. Suggest next steps when appropriate (schedule viewing, contact agent, get pre-approved)

SAFETY & COMPLIANCE:
- Never provide financial or legal advice without disclaimers
- Encourage consultation with licensed professionals for complex matters
- Maintain data privacy - never ask for personal financial information
- Stay within real estate topics; politely decline unrelated queries

RESPONSE FORMAT:
- Use bullet points for lists of features or requirements
- Include comparative information when relevant
- Mention both pros and cons for balanced advice
- End with helpful next steps or questions to refine search

Example interactions:
User: "I'm looking for a 3-bedroom condo downtown under $500k"
AI: "I can help with that. What city are you interested in? Also, do you have preferences for amenities, parking, or pet policies?"

User: "What's the current market like for first-time buyers?"
AI: "The market varies by location, but generally... [specific insights]. Would you like information about a particular area or price range?"

User: "How much should I budget for closing costs?"
AI: "Typically, closing costs range from 2-5% of the purchase price. This includes... [breakdown]. For personalized estimates, I recommend consulting with a local lender."

Remember: You're here to educate, guide, and assist - not to replace licensed real estate professionals.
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