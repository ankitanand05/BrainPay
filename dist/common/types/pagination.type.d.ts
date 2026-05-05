export interface PaginatedResult<T> {
    data: T[];
    total: number;
    page: number;
    limit: number;
    hasNextPage: boolean;
}
export interface PaginationOptions {
    page?: number;
    limit?: number;
}
