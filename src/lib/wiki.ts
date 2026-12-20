import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeSlug from 'rehype-slug';
import rehypeStringify from 'rehype-stringify';
import { toString } from 'mdast-util-to-string';
import { visit } from 'unist-util-visit';
import type { Root, RootContent, Heading } from 'mdast';
import type { Root as HastRoot } from 'hast';

const WIKI_RAW = 'https://raw.githubusercontent.com/wiki/CitiesSkylinesMultiplayer/CSM';
const WIKI_WEB = 'https://github.com/CitiesSkylinesMultiplayer/CSM/wiki';
const WIKI_GIT = 'https://github.com/CitiesSkylinesMultiplayer/CSM.wiki.git';

export const wikiEditUrl = (page: string) => `${WIKI_WEB}/${page}`;

export interface TocEntry {
  depth: number;
  text: string;
  id: string;
}

export interface FaqEntry {
  question: string;
  answer: string;
}

export interface WikiPage {
  html: string;
  toc: TocEntry[];
  faq: FaqEntry[];
  /**
   * When the page was last edited on the wiki (ISO 8601, in the editor's own
   * timezone), if the wiki's history could be read.
   */
  updated?: string;
}

/**
 * The wiki pages the site is built from, in the order they're hashed. The
 * scheduled deploy check in .github/workflows/pages.yml hashes the same pages
 * in the same order, so keep the two lists in step.
 */
export const WIKI_PAGES = ['Frequently-Asked-Questions', 'Supported-Mods'] as const;

// One fetch per page per build, so the pages and the version hash use the same bytes.
const sources = new Map<string, Promise<Uint8Array>>();

function fetchWikiSource(page: string): Promise<Uint8Array> {
  let source = sources.get(page);
  if (!source) {
    source = (async () => {
      const res = await fetch(`${WIKI_RAW}/${page}.md`);
      if (!res.ok) {
        throw new Error(`Failed to fetch wiki page "${page}": ${res.status} ${res.statusText}`);
      }
      return new Uint8Array(await res.arrayBuffer());
    })();
    sources.set(page, source);
  }
  return source;
}

/**
 * Fetches a page from the CSM GitHub wiki at build time and renders it to HTML.
 * Throws on failure so a broken fetch fails the build instead of publishing an
 * empty page (the previously deployed version stays live).
 */
export async function loadWikiPage(page: string): Promise<WikiPage> {
  const [source, updated] = await Promise.all([fetchWikiSource(page), wikiLastEdited(page)]);
  return { ...(await renderMarkdown(new TextDecoder().decode(source))), updated };
}

const run = promisify(execFile);
let wikiClone: Promise<string | undefined> | undefined;

/**
 * The date of the last wiki commit that touched a page. GitHub has no API for
 * wiki history, so this makes one history-only clone of the wiki per build
 * (no file contents, no checkout). Returns undefined if git or the network
 * fails, so a missing date never breaks the build.
 */
async function wikiLastEdited(page: string): Promise<string | undefined> {
  wikiClone ??= (async () => {
    try {
      const dir = await mkdtemp(join(tmpdir(), 'csm-wiki-'));
      await run('git', ['clone', '--quiet', '--filter=blob:none', '--no-checkout', WIKI_GIT, dir]);
      return dir;
    } catch (error) {
      console.warn(`Could not read the wiki history, so pages won't show an updated date: ${error}`);
      return undefined;
    }
  })();
  const dir = await wikiClone;
  if (!dir) return undefined;
  try {
    const { stdout } = await run('git', ['-C', dir, 'log', '-1', '--format=%cI', '--', `${page}.md`]);
    return stdout.trim() || undefined;
  } catch {
    return undefined;
  }
}

/** SHA-256 (hex) of the raw Markdown of every page in WIKI_PAGES, concatenated. */
export async function wikiVersion(): Promise<string> {
  const hash = createHash('sha256');
  for (const page of WIKI_PAGES) hash.update(await fetchWikiSource(page));
  return hash.digest('hex');
}

export async function renderMarkdown(source: string): Promise<Omit<WikiPage, 'updated'>> {
  const processor = unified().use(remarkParse).use(remarkGfm);
  const mdast = processor.runSync(processor.parse(source)) as Root;

  // The page template supplies the <h1>, so shift wiki headings so the
  // shallowest one becomes an <h2>, keeping the outline valid.
  let minDepth = 6;
  visit(mdast, 'heading', (node: Heading) => {
    minDepth = Math.min(minDepth, node.depth);
  });
  const shift = minDepth - 2;
  visit(mdast, 'heading', (node: Heading) => {
    node.depth = Math.max(1, Math.min(6, node.depth - shift)) as Heading['depth'];
  });

  const faq = await extractFaq(mdast.children);

  const hast = (await unified()
    .use(remarkRehype)
    .use(rehypeSlug)
    .use(rehypeWikiLinks)
    .run(mdast)) as HastRoot;

  const toc: TocEntry[] = [];
  visit(hast, 'element', (node) => {
    const match = /^h([23])$/.exec(node.tagName);
    if (match && typeof node.properties?.id === 'string') {
      toc.push({ depth: Number(match[1]), id: node.properties.id, text: hastText(node) });
    }
  });

  const html = unified().use(rehypeStringify).stringify(hast);
  return { html, toc, faq };
}

/**
 * Each <h2> is a question; everything up to the next <h2> is its answer.
 * Answers are kept as basic HTML, which schema.org's Answer.text allows.
 */
async function extractFaq(nodes: RootContent[]): Promise<FaqEntry[]> {
  const groups: { question: string; nodes: RootContent[] }[] = [];
  for (const node of nodes) {
    if (node.type === 'heading' && node.depth <= 2) {
      groups.push({ question: toString(node).trim(), nodes: [] });
    } else {
      groups.at(-1)?.nodes.push(structuredClone(node));
    }
  }

  const entries: FaqEntry[] = [];
  for (const g of groups) {
    if (!g.question || g.nodes.length === 0) continue;
    const hast = await unified().use(remarkRehype).run({ type: 'root', children: g.nodes });
    const answer = unified().use(rehypeStringify).stringify(hast as HastRoot).trim();
    entries.push({ question: g.question, answer });
  }
  return entries;
}

/** Point relative wiki links at GitHub, and open external links safely. */
function rehypeWikiLinks() {
  return (tree: HastRoot) => {
    visit(tree, 'element', (node) => {
      if (node.tagName !== 'a') return;
      const href = node.properties?.href;
      if (typeof href !== 'string' || href.startsWith('#')) return;
      if (!/^[a-z]+:/i.test(href)) {
        node.properties.href = `${WIKI_WEB}/${href.replace(/^\.?\//, '')}`;
      }
      node.properties.rel = ['noopener'];
    });
  };
}

function hastText(node: { children?: unknown[]; value?: unknown }): string {
  if (typeof node.value === 'string') return node.value;
  return (node.children ?? []).map((c) => hastText(c as typeof node)).join('');
}
