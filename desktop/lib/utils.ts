import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function backendRequest(endpoint: string, method: string, data: any, credentials: "include" | "omit" | "same-origin" = "omit"): Promise<Response> {
  return fetch(`${process.env.BACKEND_URL}${endpoint}`, {
    method,
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
    credentials
  })
}