import { request } from './http'
import { API_URL } from './config'

 

export const getCart = (userId) =>

  request(API_URL, `/carts/${userId}`).then((res) => res.data)

 

export const addToCart = (userId, productId, quantity) =>

  request(API_URL, '/carts', {

    method: 'POST',

    body: { user_id: userId, product_id: productId, quantity },

  }).then((res) => res.data)

 

export const updateCartItem = (itemId, quantity) =>

  request(API_URL, `/carts/items/${itemId}`, {

    method: 'PUT',

    body: { quantity },

  }).then((res) => res.data)

 

export const removeCartItem = (itemId) =>

  request(API_URL, `/carts/items/${itemId}`, { method: 'DELETE' })

 

export const clearCart = (userId) =>

  request(API_URL, `/carts/${userId}`, { method: 'DELETE' })