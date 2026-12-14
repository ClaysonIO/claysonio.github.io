#!/usr/bin/env node
// Builds blog/posts.json from the Markdown files in blog/posts.
// Each post's date is the date of the last commit that touched its file.
// Needs full git history (fetch-depth: 0 in CI). No dependencies.

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const postsDir = join(root, 'blog', 'posts');
const outFile = join(root, 'blog', 'posts.json');

function parse(source) {
  const meta = {};
  let body = source.replace(/\r\n/g, '\n');
  const frontMatter = body.match(/^---\n([\s\S]*?)\n---\n?/);
  if (frontMatter) {
    body = body.slice(frontMatter[0].length);
    for (const line of frontMatter[1].split('\n')) {
      const pair = line.match(/^(\w+):\s*(.*)$/);
      if (pair) meta[pair[1].toLowerCase()] = pair[2].replace(/^(["'])(.*)\1$/, '$2').trim();
    }
  }
  return { meta, body };
}

// Strips the Markdown syntax that shows up in a first paragraph.
function plainText(markdown) {
  return markdown
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function firstParagraph(body) {
  const paragraph = body
    .replace(/```[\s\S]*?```/g, '')
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .find((block) => block && !/^(#|>|[-*+] |\d+\. |\||<|---)/.test(block));
  const text = plainText(paragraph || '');
  return text.length > 220 ? text.slice(0, 217).replace(/\s+\S*$/, '') + '…' : text;
}

function lastEdit(file) {
  const date = execFileSync('git', ['log', '-1', '--format=%cI', '--', file], { cwd: root, encoding: 'utf8' }).trim();
  return date || null; // null: the file has never been committed
}

const posts = readdirSync(postsDir)
  .filter((name) => name.endsWith('.md'))
  .map((name) => {
    const { meta, body } = parse(readFileSync(join(postsDir, name), 'utf8'));
    const slug = name.slice(0, -3);
    const heading = body.match(/^#\s+(.+)$/m);
    return {
      slug,
      title: meta.title || (heading ? plainText(heading[1]) : slug),
      summary: meta.summary || firstParagraph(body),
      date: lastEdit(join('blog', 'posts', name)) || new Date().toISOString(),
    };
  })
  .sort((a, b) => new Date(b.date) - new Date(a.date) || a.slug.localeCompare(b.slug));

writeFileSync(outFile, JSON.stringify(posts, null, 2) + '\n');
console.log(`Wrote ${posts.length} post(s) to blog/posts.json`);
