import { headers } from "next/headers";
import {
  E2E_KIMAI_MOCK_HEADER,
  isE2eKimaiMockRequest,
  resetE2eKimaiTimerState,
} from "@/lib/kimai/e2e-mock";

export async function POST() {
  if (process.env.NODE_ENV === "production") {
    return new Response("Not found", { status: 404 });
  }

  const requestHeaders = await headers();
  if (!isE2eKimaiMockRequest(requestHeaders.get(E2E_KIMAI_MOCK_HEADER))) {
    return new Response("Forbidden", { status: 403 });
  }

  resetE2eKimaiTimerState();
  return Response.json({ ok: true });
}
