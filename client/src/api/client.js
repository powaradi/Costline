import axios from 'axios';

export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';
export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

export class ApiError extends Error {
  constructor({ status = 0, code = 'REQUEST_ERROR', message = 'Request failed', details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  // Let the browser generate the multipart boundary automatically for FormData uploads
  if (typeof FormData !== 'undefined' && config.data instanceof FormData && config.headers) {
    if (typeof config.headers.delete === 'function') {
      config.headers.delete('Content-Type');
    } else {
      delete config.headers['Content-Type'];
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status ?? 0;
    const payload = error?.response?.data?.error;

    const apiError = new ApiError({
      status,
      code: payload?.code || (error?.response ? 'REQUEST_ERROR' : 'NETWORK_ERROR'),
      message:
        payload?.message ||
        (error?.response ? error.message : 'Unable to reach the server. Check your connection.'),
      details: payload?.details,
    });

    if (status === 401 && unauthorizedHandler) {
      unauthorizedHandler({
        redirect: !error?.config?.skipAuthRedirect,
        apiError,
      });
    }

    return Promise.reject(apiError);
  }
);

/**
 * Maps server 422 validation details onto react-hook-form fields.
 * Returns a form-level fallback message if any non-field or non-422 error remains.
 */
export function applyServerErrors(err, setError, allowedFields = []) {
  if (err?.status === 422 && Array.isArray(err.details) && err.details.length > 0) {
    let unmappedMessage = '';
    for (const issue of err.details) {
      const field = issue?.path;
      if (field && allowedFields.includes(field) && issue?.message) {
        setError(field, { type: 'server', message: issue.message });
      } else if (!unmappedMessage && issue?.message) {
        unmappedMessage = issue.message;
      }
    }
    return unmappedMessage;
  }

  return err?.message || 'Something went wrong. Please try again.';
}
