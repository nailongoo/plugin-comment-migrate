export interface Data {
  nick: string
  mail: string
  link: string
  ua: string
  ip: string
  url: string
  /** Rendered HTML body. */
  comment: string
  /** Raw Markdown body (Twikoo 2.0+ exports). */
  markdown?: string
  pid?: TwikooId
  rid?: TwikooId
  /** Millisecond epoch in native exports; ISO string in some conversions. */
  created: string | number
  updated: string | number
  id?: TwikooId
  _id?: TwikooId
  isSpam?: boolean
  top?: boolean
}

export type TwikooId = string | { $oid: string }
