export type RequestMethod = 'GET' | 'POST' | 'PUT' | 'DELETE'

export type RequestData = Record<string, unknown>

export interface RequestOptions {
  path: string
  method?: RequestMethod
  data?: RequestData
  header?: Record<string, string>
}

export interface BuiltRequestOptions {
  url: string
  method: RequestMethod
  data?: RequestData
  header?: Record<string, string>
}

export interface RequestSuccessResult<T> {
  data: T
  statusCode: number
  header: Record<string, unknown>
  cookies?: string[]
  errMsg: string
}

export interface RequestFailureResult {
  errMsg: string
}

export interface RequestExecutor {
  (options: BuiltRequestOptions & {
    success?: (result: {
      data: unknown
      statusCode: number
      header: Record<string, unknown>
      cookies?: string[]
      errMsg: string
    }) => void
    fail?: (error: RequestFailureResult) => void
  }): unknown
}

export function buildUrl(baseUrl: string, path: string): string {
  const normalizedBaseUrl = baseUrl.replace(/\/+$/, '')
  const normalizedPath = path.startsWith('/') ? path : `/${path}`

  return `${normalizedBaseUrl}${normalizedPath}`
}

export function buildRequestOptions(baseUrl: string, options: RequestOptions): BuiltRequestOptions {
  return {
    url: buildUrl(baseUrl, options.path),
    method: options.method ?? 'GET',
    data: options.data,
    header: options.header,
  }
}

export function createRequester(baseUrl: string, executor: RequestExecutor) {
  return function request<T>(options: RequestOptions): Promise<RequestSuccessResult<T>> {
    const requestOptions = buildRequestOptions(baseUrl, options)

    return new Promise((resolve, reject) => {
      executor({
        ...requestOptions,
        success: (result) => {
          resolve(result as RequestSuccessResult<T>)
        },
        fail: (error) => {
          reject(new Error(error.errMsg))
        },
      })
    })
  }
}
