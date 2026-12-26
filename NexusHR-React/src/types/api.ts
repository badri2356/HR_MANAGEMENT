// Same shape as ApiResponse.java in employee-service:
// { "isError": false, "data": {...}, "message": "Data fetched successfully" }
export interface ApiResponse<T> {
  isError: boolean
  data: T
  message: string
}

// Same shape as PageResponse.java
// "page" starts from 0 (Spring's way), so page 0 = the first page.
export interface PageResponse<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  last: boolean
}