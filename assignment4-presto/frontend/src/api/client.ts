import backendConfig from '../../backend.config.json';

const API_BASE_URL = `http://localhost:${backendConfig.BACKEND_PORT}`;

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  token?: string | null;
  body?: unknown;
};

type ApiErrorShape = {
  error?: string;
};

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', token, body } = options;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const responseJson = (await response.json()) as T | ApiErrorShape;

  if (!response.ok) {
    const maybeError = responseJson as ApiErrorShape;
    const message = maybeError.error ? maybeError.error : 'Request failed. Please try again.';
    throw new ApiError(message, response.status);
  }

  return responseJson as T;
}

