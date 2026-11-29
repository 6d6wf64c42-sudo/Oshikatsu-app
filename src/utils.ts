export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  return '予期しないエラーが起きました';
}

export function singleParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}
