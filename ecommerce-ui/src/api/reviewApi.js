import { request } from './http'
import { API_URL } from './config'

 

export const getProductReviews = (productId) =>

  request(API_URL, `/reviews/product/${productId}`).then((res) => res.data)

 

export const createReview = ({ productId, userId, rating, comment }) =>

  request(API_URL, '/reviews', {

    method: 'POST',

    body: { product_id: productId, user_id: userId, rating, comment },

  }).then((res) => res.data)