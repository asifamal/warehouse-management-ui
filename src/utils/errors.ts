import axios from 'axios'

export function getApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    return String(error.response?.data?.error || error.response?.data?.detail || 'The request could not be completed.')
  }
  return 'An unexpected error occurred.'
}
