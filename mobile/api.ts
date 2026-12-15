const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/$/, "");

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function request<T>(path: string, token?: string, body?: object): Promise<T> {
  if (!apiUrl) throw new Error("Set EXPO_PUBLIC_API_URL in mobile/.env to your API address, then restart Expo.");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${apiUrl}${path}`, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const data = await response.json();
    if (!response.ok) throw new ApiError(response.status, [data.message].flat().filter(Boolean).join(" ") || "The request failed.");
    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new Error("Could not reach the API. Check your connection and the API address, then try again.");
  } finally {
    clearTimeout(timeout);
  }
}
