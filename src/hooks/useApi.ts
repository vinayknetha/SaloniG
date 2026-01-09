import { useState, useCallback, useRef } from 'react';
import { useToast } from '../contexts';

interface UseApiOptions {
  retries?: number;
  retryDelay?: number;
  showErrorToast?: boolean;
  showSuccessToast?: boolean;
  successMessage?: string;
  errorMessage?: string;
}

interface ApiState<T> {
  data: T | null;
  isLoading: boolean;
  error: string | null;
}

type FetchFn = () => Promise<Response>;

// Helper to extract data from API response (handles both old and new format)
const extractData = <T,>(response: any): T => {
  if (response && typeof response === 'object' && 'data' in response) {
    return response.data;
  }
  return response;
};

export function useApi<T = any>() {
  const [state, setState] = useState<ApiState<T>>({
    data: null,
    isLoading: false,
    error: null
  });
  const toast = useToast();
  const abortControllerRef = useRef<AbortController | null>(null);

  const execute = useCallback(async (
    fetchFn: FetchFn,
    options: UseApiOptions = {}
  ): Promise<T | null> => {
    const {
      retries = 3,
      retryDelay = 1000,
      showErrorToast = true,
      showSuccessToast = false,
      successMessage,
      errorMessage
    } = options;

    // Cancel any pending request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    setState(prev => ({ ...prev, isLoading: true, error: null }));

    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const response = await fetchFn();

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          const message = errorData.message || errorData.error || `Request failed with status ${response.status}`;
          throw new Error(message);
        }

        const jsonData = await response.json();
        const result = extractData<T>(jsonData);

        setState({ data: result, isLoading: false, error: null });

        if (showSuccessToast && successMessage) {
          toast.success('Success', successMessage);
        }

        return result;
      } catch (error) {
        // Don't retry if request was aborted
        if (error instanceof Error && error.name === 'AbortError') {
          setState(prev => ({ ...prev, isLoading: false }));
          return null;
        }

        lastError = error instanceof Error ? error : new Error('Unknown error');

        if (attempt < retries) {
          // Wait before retry with exponential backoff
          const delay = retryDelay * Math.pow(2, attempt);
          console.log(`API request failed, retrying in ${delay}ms... (attempt ${attempt + 1}/${retries})`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    // All retries failed
    const finalErrorMessage = errorMessage || lastError?.message || 'Request failed';
    setState(prev => ({ ...prev, isLoading: false, error: finalErrorMessage }));

    if (showErrorToast) {
      toast.error('Request Failed', finalErrorMessage);
    }

    return null;
  }, [toast]);

  const reset = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setState({ data: null, isLoading: false, error: null });
  }, []);

  const cancel = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setState(prev => ({ ...prev, isLoading: false }));
  }, []);

  return {
    ...state,
    execute,
    reset,
    cancel
  };
}

// Convenience hooks for common HTTP methods
export function useGet<T = any>() {
  const api = useApi<T>();

  const get = useCallback(async (
    url: string,
    options?: UseApiOptions
  ): Promise<T | null> => {
    return api.execute(() => fetch(url), options);
  }, [api]);

  return { ...api, get };
}

export function usePost<T = any>() {
  const api = useApi<T>();

  const post = useCallback(async (
    url: string,
    body: any,
    options?: UseApiOptions
  ): Promise<T | null> => {
    return api.execute(() => fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }), options);
  }, [api]);

  return { ...api, post };
}

export function usePut<T = any>() {
  const api = useApi<T>();

  const put = useCallback(async (
    url: string,
    body: any,
    options?: UseApiOptions
  ): Promise<T | null> => {
    return api.execute(() => fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }), options);
  }, [api]);

  return { ...api, put };
}

export function useDelete<T = any>() {
  const api = useApi<T>();

  const del = useCallback(async (
    url: string,
    options?: UseApiOptions
  ): Promise<T | null> => {
    return api.execute(() => fetch(url, { method: 'DELETE' }), options);
  }, [api]);

  return { ...api, del };
}
