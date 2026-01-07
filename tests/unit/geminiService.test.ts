import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GeminiService } from '../../services/geminiService';

// Mock the GoogleGenAI module
vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(() => ({
    models: {
      generateContent: vi.fn().mockResolvedValue({
        text: 'Mocked AI response',
      }),
    },
  })),
}));

describe('GeminiService', () => {
  let service: GeminiService;

  beforeEach(() => {
    service = new GeminiService();
    vi.clearAllMocks();
  });

  describe('getStyleRecommendation', () => {
    it('should return a fallback message when no API key is configured', async () => {
      // Without API key, should return default message
      const result = await service.getStyleRecommendation('John', ['Hair Cut']);
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('should handle empty service history', async () => {
      const result = await service.getStyleRecommendation('John', []);
      expect(typeof result).toBe('string');
    });

    it('should handle null/undefined client name gracefully', async () => {
      // @ts-expect-error Testing null handling
      const result = await service.getStyleRecommendation(null, ['Hair Cut']);
      expect(typeof result).toBe('string');
    });

    it('should handle empty client name', async () => {
      const result = await service.getStyleRecommendation('', ['Hair Cut']);
      expect(typeof result).toBe('string');
    });
  });

  describe('generateSummary', () => {
    it('should return a fallback message when no API key is configured', async () => {
      const result = await service.generateSummary(['Hair Cut', 'Beard Trim'], '30 minutes');
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('should handle empty services array', async () => {
      const result = await service.generateSummary([], '0 minutes');
      expect(typeof result).toBe('string');
    });

    it('should handle single service', async () => {
      const result = await service.generateSummary(['Hair Cut'], '20 minutes');
      expect(typeof result).toBe('string');
    });

    it('should handle multiple services', async () => {
      const services = ['Hair Cut', 'Beard Trim', 'Hair Wash'];
      const result = await service.generateSummary(services, '1 hour');
      expect(typeof result).toBe('string');
    });
  });
});
