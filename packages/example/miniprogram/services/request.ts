import apiConfig from '../generated/api'
import {
  buildRequestOptions as buildRuntimeRequestOptions,
  createRequester,
} from './request-core'

export type {
  BuiltRequestOptions,
  RequestMethod,
  RequestOptions,
  RequestSuccessResult,
} from './request-core'

export function buildRequestOptions(options: import('./request-core').RequestOptions) {
  return buildRuntimeRequestOptions(apiConfig.apiBaseUrl, options)
}

export const request = createRequester(apiConfig.apiBaseUrl, wx.request)
