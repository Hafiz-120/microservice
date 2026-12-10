import { request } from './http'
import { API_URL } from './config'

export async function loginRequest(credentials) {
  const response = await request(API_URL, '/auth/login', {
    method: 'POST',
    body: credentials,
  })
  return response.data
}

export async function getCurrentUser() {
  const response = await request(API_URL, '/auth/me')
  return response.data
}
