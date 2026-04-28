import type { TocItem } from '../../shared/types';

type TocProps = {
  items: TocItem[];
  activeId: string | null;
  visible: boolean;
  onNavigate?: (id: string) => void;
};

export function Toc({ items, activeId, visible, onNavigate }: TocProps) {
  const focusedItems = items.filter((item) => item.level <= 3);

  function jumpToHeading(item: TocItem) {
    onNavigate?.(item.id);

    const target = document.getElementById(item.id);
    if (!target) return;

    window.history.pushState(null, '', `#${item.id}`);
    if (typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }

  return (
    <aside className={visible ? 'toc-panel is-visible' : 'toc-panel'} aria-label="文档目录">
      <div className="toc-title">目录</div>
      {focusedItems.length === 0 ? (
        <p className="toc-empty">这份文档还没有标题层级。</p>
      ) : (
        <nav>
          {focusedItems.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={item.id === activeId ? 'toc-link is-active' : 'toc-link'}
              style={{ paddingLeft: `${Math.max(0, item.level - 1) * 12}px` }}
              onClick={(event) => {
                event.preventDefault();
                jumpToHeading(item);
              }}
            >
              {item.text}
            </a>
          ))}
        </nav>
      )}
    </aside>
  );
}
