import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  return NextResponse.json(
    {
      status: "ok",
      service: "3j-jobs",
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
