import { request } from './http'
import { API_URL } from './config'

 

export const getProducts = () =>

  request(API_URL, '/products').then((res) => res.data)

 

export const getProduct = (id) =>
  request(API_URL, `/products/${id}`).then((res) => res.data)

export const createProduct = (product) =>
  request(API_URL, '/products', { method: 'POST', body: product })
    .then((res) => res.data)