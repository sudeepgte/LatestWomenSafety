export function pageParams(rawPage: string | null | undefined, pageSize = 12) {
  const page = Math.max(1, Number.parseInt(rawPage || "1", 10) || 1);
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

export function pageMeta(total: number, page: number, pageSize: number) {
  return { total, page, pageSize, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}
