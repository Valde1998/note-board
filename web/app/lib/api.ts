const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4200";

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export async function request<T>(path: string, method: string, token?: string, body?: object): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${apiUrl}${path}`, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    if (response.status === 204) return undefined as T;
    const data = await response.json();
    if (!response.ok) {
      const message = [data.message].flat().filter((item) => typeof item === "string").join(" ");
      throw new ApiError(response.status, message || "The request failed.");
    }
    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new Error("Could not reach the API. Check your connection, then try again.");
  } finally {
    clearTimeout(timeout);
  }
}
