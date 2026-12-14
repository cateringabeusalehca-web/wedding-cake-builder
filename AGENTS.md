# Integration architecture

- Author the remote MCP server in `src/lib/mcp/` with the SDK's Classic Vite plugin; the generated edge function is SDK-owned and activates only on app publish.
- Forward verified OAuth caller tokens through the shared lazy database factory; retain the OAuth client claim check and existing administrator RLS to avoid privilege escalation.
- Validate login return URLs once with `oauthReturnPath`; preserve consent parameters through sign-in and sign-up without allowing external redirects.
- Keep MCP status inputs aligned with the existing Admin dashboard using the shared schema, so assistants cannot create unsupported pipeline states.
- Register browser tools in the screen that owns their visible data and use the shared telemetry helper; browser tools do not replace the remote OAuth server.