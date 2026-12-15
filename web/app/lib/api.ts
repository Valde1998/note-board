const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4200";

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
  }
}

export async function request<T>(path: string, method: string, token?: string, body?: object): Promise<T> {
  const response = await fetch(`${apiUrl}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 204) return undefined as T;
  const data = await response.json();
  if (!response.ok) {
    const message = [data.message].flat().filter((item) => typeof item === "string").join(" ");
    throw new ApiError(message || "The request failed.", response.status);
  }
  return data;
}
