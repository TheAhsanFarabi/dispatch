import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { url, method, headers, body } = await req.json() as {
      url: string;
      method: string;
      headers?: Record<string, string>;
      body?: string;
    };

    if (!url) return NextResponse.json({ error: "url required" }, { status: 400 });

    const fetchOpts: RequestInit = {
      method: method || "GET",
      headers: headers || {},
    };
    if (body) fetchOpts.body = body;

    const resp = await fetch(url, fetchOpts);

    const respHeaders: Record<string, string> = {};
    resp.headers.forEach((v, k) => { respHeaders[k] = v; });

    const ct = resp.headers.get("content-type") || "";
    let respBody: unknown;
    try {
      respBody = ct.includes("json") ? await resp.json() : await resp.text();
    } catch {
      respBody = "";
    }

    return NextResponse.json({
      status: resp.status,
      statusText: resp.statusText,
      headers: respHeaders,
      body: respBody,
    });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 500 }
    );
  }
}
