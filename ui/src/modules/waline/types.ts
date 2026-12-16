export interface MyData {
  data: Data
}

export interface Data {
  Comment: Comment[]
}

/**
 * One Waline comment record. Depending on the storage backend (LeanCloud,
 * MongoDB, MySQL, PostgreSQL, SQLite) ids may be strings or numbers.
 */
export interface Comment {
  nick: string
  ip: string
  like?: string | number
  mail: string
  ua: string
  insertedAt?: string
  pid?: string | number
  status?: string
  link?: string
  comment: string
  url?: string
  rid?: string | number
  objectId: string | number
  createdAt: string
  updatedAt: string
}
