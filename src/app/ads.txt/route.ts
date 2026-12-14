import { adsense } from "@/lib/site";

export const dynamic = "force-static";

export function GET() {
  const line = adsense
    ? `google.com, ${adsense.slice(3)}, DIRECT, f08c47fec0942fa0`
    : "# No ad sellers configured";
  return new Response(`${line}\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
