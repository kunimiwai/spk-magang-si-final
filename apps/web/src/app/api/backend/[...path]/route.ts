import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

async function proxyRequest(request: NextRequest) {
  const path = request.nextUrl.pathname.replace(/^\/api\/backend\/?/, "");
  const base = process.env.API_INTERNAL_URL ?? "http://localhost:4000/api";
  const token = request.cookies.get("spk_access")?.value;
  const headers = new Headers();
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  headers.set("accept", request.headers.get("accept") ?? "application/json");
  if (token) headers.set("authorization", "Bearer " + token);
  const method = request.method;
  const body = method === "GET" || method === "HEAD" ? undefined : await request.arrayBuffer();
  let upstream: Response;
  try {
    upstream = await fetch(base + "/" + path + request.nextUrl.search, { method, headers, body, cache: "no-store", signal: AbortSignal.timeout(path === "recommendations/latest" ? 90000 : 30000) });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") return NextResponse.json({ message: "Waktu respons API terlampaui. Periksa status sebelum mengulangi proses." }, { status: 504 });
    return NextResponse.json({ message: "API belum dapat dijangkau" }, { status: 502 });
  }
  const responseHeaders = new Headers();
  const type = upstream.headers.get("content-type");
  const disposition = upstream.headers.get("content-disposition");
  if (type) responseHeaders.set("content-type", type);
  if (disposition) responseHeaders.set("content-disposition", disposition);
  if (path === "auth/login" && upstream.ok) {
    const payload = await upstream.json() as { accessToken?: string; expiresIn?: number; user?: unknown };
    if (!payload.accessToken) return NextResponse.json({ message: "Respons login tidak valid" }, { status: 502 });
    const response = NextResponse.json({ user: payload.user });
    response.cookies.set("spk_access", payload.accessToken, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: payload.expiresIn ?? 3600,
    });
    return response;
  }
  if (upstream.status === 204 || upstream.status === 205 || upstream.status === 304) {
    return new NextResponse(null, { status: upstream.status, headers: responseHeaders });
  }
  if (type?.includes("application/json")) {
    const body = await upstream.text();
    return NextResponse.json(body.trim() ? JSON.parse(body) : null, { status: upstream.status, headers: responseHeaders });
  }
  return new NextResponse(await upstream.arrayBuffer(), { status: upstream.status, headers: responseHeaders });
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
