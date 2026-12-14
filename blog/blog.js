// Blog helpers shared by the home page and /blog/.
// Posts are Markdown files in /blog/posts; /blog/posts.json (built by
// scripts/build-blog.mjs) lists them with their last-edit dates.
const Blog = (() => {
  const dateFormat = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  const formatDate = (iso) => dateFormat.format(new Date(iso));

  async function loadPosts() {
    const response = await fetch('/blog/posts.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`posts.json: ${response.status}`);
    return response.json();
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function dateEl(iso) {
    const time = el('time', 'post-date', formatDate(iso));
    time.dateTime = iso;
    return time;
  }

  function postCard(post) {
    const card = el('article', 'post-card');
    const heading = el('h3');
    const link = el('a', null, post.title);
    link.href = `/blog/?post=${encodeURIComponent(post.slug)}`;
    heading.append(link);
    card.append(heading, dateEl(post.date));
    if (post.summary) card.append(el('p', null, post.summary));
    return card;
  }

  // Fills `container` with post cards, newest first; `limit` caps the count.
  async function renderList(container, limit) {
    try {
      const posts = await loadPosts();
      const shown = limit ? posts.slice(0, limit) : posts;
      container.replaceChildren(...(shown.length ? shown.map(postCard) : [el('p', 'post-empty', 'No posts yet.')]));
    } catch (error) {
      console.error(error);
      container.replaceChildren(el('p', 'post-empty', "Posts couldn't be loaded."));
    }
  }

  function stripFrontMatter(markdown) {
    return markdown.replace(/\r\n/g, '\n').replace(/^---\n[\s\S]*?\n---\n?/, '');
  }

  // Renders one post into `container`. Needs `marked` on the page.
  async function renderPost(container, slug) {
    try {
      const posts = await loadPosts();
      const post = posts.find((candidate) => candidate.slug === slug);
      if (!post) {
        container.replaceChildren(el('p', 'post-empty', 'That post could not be found.'));
        return;
      }
      const response = await fetch(`/blog/posts/${encodeURIComponent(post.slug)}.md`, { cache: 'no-cache' });
      if (!response.ok) throw new Error(`${post.slug}.md: ${response.status}`);
      const body = el('div');
      body.innerHTML = marked.parse(stripFrontMatter(await response.text()));
      const date = dateEl(post.date);
      const title = body.querySelector('h1');
      if (title) {
        title.after(date);
      } else {
        body.prepend(el('h1', null, post.title), date);
      }
      container.replaceChildren(...body.childNodes);
      document.title = `${post.title} — Daniel Clayson`;
    } catch (error) {
      console.error(error);
      container.replaceChildren(el('p', 'post-empty', "This post couldn't be loaded."));
    }
  }

  return { renderList, renderPost };
})();
