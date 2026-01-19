import { describe, it, expect } from 'vitest';
import { AVAILABLE_SERVICES, MOCK_CLIENTS } from '../../constants';

describe('AVAILABLE_SERVICES', () => {
  it('should have services defined', () => {
    expect(AVAILABLE_SERVICES).toBeDefined();
    expect(Array.isArray(AVAILABLE_SERVICES)).toBe(true);
    expect(AVAILABLE_SERVICES.length).toBeGreaterThan(0);
  });

  it('each service should have required properties', () => {
    AVAILABLE_SERVICES.forEach((service) => {
      expect(service).toHaveProperty('id');
      expect(service).toHaveProperty('name');
      expect(service).toHaveProperty('price');
      expect(service).toHaveProperty('estimatedDuration');
    });
  });

  it('each service should have valid id', () => {
    AVAILABLE_SERVICES.forEach((service) => {
      expect(typeof service.id).toBe('string');
      expect(service.id.length).toBeGreaterThan(0);
    });
  });

  it('each service should have valid name', () => {
    AVAILABLE_SERVICES.forEach((service) => {
      expect(typeof service.name).toBe('string');
      expect(service.name.length).toBeGreaterThan(0);
    });
  });

  it('each service should have valid price (positive number)', () => {
    AVAILABLE_SERVICES.forEach((service) => {
      expect(typeof service.price).toBe('number');
      expect(service.price).toBeGreaterThan(0);
    });
  });

  it('each service should have valid duration (positive number)', () => {
    AVAILABLE_SERVICES.forEach((service) => {
      expect(typeof service.estimatedDuration).toBe('number');
      expect(service.estimatedDuration).toBeGreaterThan(0);
    });
  });

  it('service ids should be unique', () => {
    const ids = AVAILABLE_SERVICES.map((s) => s.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });

  it('should include common services', () => {
    const serviceNames = AVAILABLE_SERVICES.map((s) => s.name.toLowerCase());
    expect(serviceNames.some((name) => name.includes('hair cut'))).toBe(true);
    expect(serviceNames.some((name) => name.includes('beard'))).toBe(true);
  });
});

describe('MOCK_CLIENTS', () => {
  it('should be a defined array (can be empty as clients are fetched from API)', () => {
    expect(MOCK_CLIENTS).toBeDefined();
    expect(Array.isArray(MOCK_CLIENTS)).toBe(true);
  });

  it('each client should have required properties if present', () => {
    MOCK_CLIENTS.forEach((client) => {
      expect(client).toHaveProperty('id');
      expect(client).toHaveProperty('name');
      expect(client).toHaveProperty('phone');
      expect(client).toHaveProperty('email');
    });
  });

  it('each client should have valid id if present', () => {
    MOCK_CLIENTS.forEach((client) => {
      expect(typeof client.id).toBe('string');
      expect(client.id.length).toBeGreaterThan(0);
    });
  });

  it('each client should have valid name if present', () => {
    MOCK_CLIENTS.forEach((client) => {
      expect(typeof client.name).toBe('string');
      expect(client.name.trim().length).toBeGreaterThan(0);
    });
  });

  it('each client should have valid phone number format if present', () => {
    const phoneRegex = /^[6-9]\d{9}$/;
    MOCK_CLIENTS.forEach((client) => {
      expect(typeof client.phone).toBe('string');
      expect(phoneRegex.test(client.phone)).toBe(true);
    });
  });

  it('each client should have valid email format if present', () => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    MOCK_CLIENTS.forEach((client) => {
      expect(typeof client.email).toBe('string');
      expect(emailRegex.test(client.email)).toBe(true);
    });
  });

  it('client ids should be unique if present', () => {
    const ids = MOCK_CLIENTS.map((c) => c.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });

  it('client phones should be unique if present', () => {
    const phones = MOCK_CLIENTS.map((c) => c.phone);
    const uniquePhones = new Set(phones);
    expect(uniquePhones.size).toBe(phones.length);
  });
});
