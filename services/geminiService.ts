
import { GoogleGenAI } from "@google/genai";

let ai: GoogleGenAI | null = null;

function getAI(): GoogleGenAI | null {
  if (ai) return ai;
  const apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY;
  if (apiKey) {
    ai = new GoogleGenAI({ apiKey });
  }
  return ai;
}

export class GeminiService {
  async getStyleRecommendation(clientName: string, serviceHistory: string[]) {
    try {
      const client = getAI();
      if (!client) {
        return "Keep looking sharp today!";
      }
      const response = await client.models.generateContent({
        model: 'gemini-2.0-flash',
        contents: `As a professional barber, give a 1-sentence friendly style recommendation for ${clientName} who usually gets ${serviceHistory.join(', ')}. Keep it short and encouraging.`,
        config: {
          temperature: 0.7,
          maxOutputTokens: 100,
        }
      });
      return response.text;
    } catch (error) {
      console.error("Gemini Error:", error);
      return "Keep looking sharp today!";
    }
  }

  async generateSummary(services: string[], totalTime: string) {
    try {
      const client = getAI();
      if (!client) {
        return "Thank you for visiting SalonMate! Hope you love your new look.";
      }
      const response = await client.models.generateContent({
        model: 'gemini-2.0-flash',
        contents: `Create a very brief summary message for a client who just received: ${services.join(', ')}. Mention it took about ${totalTime}. Be professional.`,
        config: {
          temperature: 0.5,
          maxOutputTokens: 100,
        }
      });
      return response.text;
    } catch (error) {
      console.error("Gemini Error:", error);
      return "Thank you for visiting SalonMate! Hope you love your new look.";
    }
  }
}

export const geminiService = new GeminiService();
