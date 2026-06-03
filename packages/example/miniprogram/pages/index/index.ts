import apiConfig from '../../generated/api'
import ossConfig from '../../generated/oss'
import appConfig from '../../generated/app'
import { buildRequestOptions, request } from '../../services/request'

const requestDemo = buildRequestOptions({
  path: '/health',
  method: 'GET',
})

Component({
  data: {
    configCard: {
      env: apiConfig.env,
      apiBaseUrl: apiConfig.apiBaseUrl,
      ossBaseUrl: ossConfig.ossBaseUrl,
      enableMock: appConfig.enableMock ? 'true' : 'false',
    },
    requestDemo: {
      url: requestDemo.url,
      method: requestDemo.method,
    },
    requestResult: '尚未发起请求',
  },
  methods: {
    bindViewTap() {
      wx.navigateTo({
        url: '../logs/logs',
      })
    },
    async runRequestDemo() {
      this.setData({
        requestResult: '请求发送中...',
      })

      try {
        const result = await request<unknown>({
          path: '/health',
          method: 'GET',
        })

        this.setData({
          requestResult: `请求成功: ${result.statusCode}`,
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : 'unknown error'
        this.setData({
          requestResult: `请求失败: ${message}`,
        })
      }
    },
  },
})
