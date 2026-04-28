import type { TocItem } from '../../shared/types';

type TocProps = {
  items: TocItem[];
  activeId: string | null;
  visible: boolean;
};

export function Toc({ items, activeId, visible }: TocProps) {
  const focusedItems = items.filter((item) => item.level <= 3);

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
            >
              {item.text}
            </a>
          ))}
        </nav>
      )}
    </aside>
  );
}
