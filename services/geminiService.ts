
import { GoogleGenAI } from "@google/genai";

// Initialize the Gemini API client according to guidelines.
// Always use const ai = new GoogleGenAI({apiKey: process.env.API_KEY});
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export class GeminiService {
  async getStyleRecommendation(clientName: string, serviceHistory: string[]) {
    try {
      // Use ai.models.generateContent to query GenAI with model and prompt.
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `As a professional barber, give a 1-sentence friendly style recommendation for ${clientName} who usually gets ${serviceHistory.join(', ')}. Keep it short and encouraging.`,
        config: {
          temperature: 0.7,
          maxOutputTokens: 100,
        }
      });
      // Extract the generated text content by accessing the .text property directly.
      return response.text;
    } catch (error) {
      console.error("Gemini Error:", error);
      return "Keep looking sharp today!";
    }
  }

  async generateSummary(services: string[], totalTime: string) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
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
