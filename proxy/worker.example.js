// Cloudflare Worker example — secrets via wrangler secret, never commit.
// Verify Cloudflare Access JWT / owner email before any data response.
export default { async fetch(req, env) {
  const email = req.headers.get("Cf-Access-Authenticated-User-Email");
  if (!email || email !== env.OWNER_EMAIL) return new Response("Forbidden", {status:403});
  return Response.json({ok:true, note:"wire Sheets/Drive/GitHub read-only aggregates here"});
}};
