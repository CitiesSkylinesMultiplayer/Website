import type { APIRoute } from 'astro';
import { wikiVersion } from '../lib/wiki';

// Hash of the wiki pages this build was made from. The scheduled workflow run
// compares it with the current wiki and only redeploys when they differ.
export const GET: APIRoute = async () => new Response(await wikiVersion());
