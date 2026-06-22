export type Platform = 'xiaohongshu' | 'douyin' | 'mp-weixin'

export interface ExtractedPostDto {
  id: string
  platform: Platform
  url: string
  title: string
  content: string
  tags: string[]
  author: string | null
  coverImageUrls: string[]
  /** 由客户端提取脚本采集的原始 DOM 摘要，仅用于审计调试 */
  rawHtmlExcerpt: string | null
  createdAt: string
}

/** 客户端 Electron 抓到后 POST 给服务端的 payload */
export interface CreateExtractedPostRequest {
  platform: Platform
  url: string
  title: string
  content: string
  tags?: string[]
  author?: string
  coverImageUrls?: string[]
  rawHtmlExcerpt?: string
}

export type CloneStrength = 'soft' | 'rewrite' | 'original'

export interface CloneRequest {
  extractedPostId: string
  strength: CloneStrength
  /** 用户额外要求 */
  hint?: string
}

export interface DraftDto {
  id: string
  title: string
  content: string
  sourcePostId: string | null
  createdAt: string
  updatedAt: string
}
