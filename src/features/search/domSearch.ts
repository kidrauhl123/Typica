export function clearSearchHighlights(root: HTMLElement) {
  const marks = Array.from(root.querySelectorAll('mark.search-match'));
  for (const mark of marks) {
    const parent = mark.parentNode;
    if (!parent) continue;
    parent.replaceChild(document.createTextNode(mark.textContent ?? ''), mark);
    parent.normalize();
  }
}

function createTextWalker(root: HTMLElement, query: string) {
  const normalizedQuery = query.toLocaleLowerCase();
  return document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const text = node.nodeValue ?? '';
      const parent = node.parentElement;
      if (!text.trim() || !parent) return NodeFilter.FILTER_REJECT;
      if (parent.closest('mark.search-match')) return NodeFilter.FILTER_REJECT;
      return text.toLocaleLowerCase().includes(normalizedQuery) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
}

export function countSearchMatches(root: HTMLElement, query: string) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) return 0;

  let count = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const text = node.nodeValue ?? '';
      const parent = node.parentElement;
      if (!text.trim() || !parent) return NodeFilter.FILTER_REJECT;
      if (parent.closest('mark.search-match')) return NodeFilter.FILTER_REJECT;
      return text.toLocaleLowerCase().includes(normalizedQuery)
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT;
    },
  });

  while (walker.nextNode()) {
    const text = walker.currentNode.nodeValue?.toLocaleLowerCase() ?? '';
    let fromIndex = 0;
    while (fromIndex < text.length) {
      const index = text.indexOf(normalizedQuery, fromIndex);
      if (index === -1) break;
      count += 1;
      fromIndex = index + normalizedQuery.length;
    }
  }

  return count;
}

export function highlightSearchMatches(root: HTMLElement, query: string) {
  clearSearchHighlights(root);
  const needle = query.trim();
  if (!needle) return [];

  const walker = createTextWalker(root, needle);
  const textNodes: Text[] = [];
  let nextNode = walker.nextNode();
  while (nextNode) {
    textNodes.push(nextNode as Text);
    nextNode = walker.nextNode();
  }

  const matches: HTMLElement[] = [];
  const lowerNeedle = needle.toLocaleLowerCase();

  for (const textNode of textNodes) {
    const text = textNode.nodeValue ?? '';
    const lowerText = text.toLocaleLowerCase();
    const fragment = document.createDocumentFragment();
    let cursor = 0;
    let matchIndex = lowerText.indexOf(lowerNeedle);

    while (matchIndex >= 0) {
      if (matchIndex > cursor) {
        fragment.append(document.createTextNode(text.slice(cursor, matchIndex)));
      }

      const mark = document.createElement('mark');
      mark.className = 'search-match';
      mark.textContent = text.slice(matchIndex, matchIndex + needle.length);
      fragment.append(mark);
      matches.push(mark);

      cursor = matchIndex + needle.length;
      matchIndex = lowerText.indexOf(lowerNeedle, cursor);
    }

    if (cursor < text.length) {
      fragment.append(document.createTextNode(text.slice(cursor)));
    }

    textNode.parentNode?.replaceChild(fragment, textNode);
  }

  return matches;
}

export function setActiveSearchMatch(matches: HTMLElement[], activeIndex: number) {
  matches.forEach((match, index) => {
    match.classList.toggle('is-current', index === activeIndex);
  });
}
