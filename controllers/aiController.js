const OpenAI = require('openai');
require('dotenv').config();

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

exports.generateDescription = async (req, res) => {
  const { title, location, features } = req.body;
  
  try {
    const prompt = `Write a professional real estate description for a property named "${title}" located in ${location}, Cebu. Features: ${features}. Keep it under 100 words.`;
    
    const completion = await openai.chat.completions.create({
      messages: [
        { role: "system", content: "You are a real estate expert." }, 
        { role: "user", content: prompt }
      ],
      model: "gpt-3.5-turbo",
    });

    res.json({ description: completion.choices[0].message.content });
  } catch (error) {
    console.error("AI Error:", error);
    res.status(503).json({ 
      description: "AI Service unavailable. Please try again later.",
      error: error.message 
    });
  }
};