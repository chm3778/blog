import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import AppIcon from "./AppIcon";
import { dedupeTags, getPrimaryTag, matchByTagQuery } from "../../lib/tags";
import { withBase } from "../../lib/url";

interface SearchItem {
  title: string;
  description: string;
  slug: string;
  tags: string[];
  date: string;
}

export default function SearchModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchItem[]>([]);
  const [allPosts, setAllPosts] = useState<SearchItem[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch(withBase("/search-index.json"))
      .then((res) => res.json())
      .then((data: SearchItem[]) => setAllPosts(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    const openSearch = () => setIsOpen(true);
    window.addEventListener("open-search", openSearch);
    return () => window.removeEventListener("open-search", openSearch);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
      setQuery("");
      setResults([]);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    const q = query.toLowerCase();
    const filtered = allPosts.filter(
      (post) =>
        post.title.toLowerCase().includes(q) ||
        post.description.toLowerCase().includes(q) ||
        matchByTagQuery(q, post.tags),
    );

    setResults(filtered);
  }, [query, allPosts]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <motion.button
            aria-label="关闭搜索"
            className="absolute inset-0 bg-black/40 backdrop-blur-sm dark:bg-black/60"
            onClick={() => setIsOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="搜索文章"
            className="panel-paper relative w-full max-w-xl overflow-hidden rounded-lg bg-surface-elevated shadow-2xl dark:bg-dark-surface-elevated"
            initial={{ opacity: 0, scale: 0.96, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -20 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
          >
            <div className="flex items-center gap-3 border-b border-border-subtle bg-surface-alt/35 px-5 py-4 dark:border-dark-border-subtle dark:bg-dark-surface-alt/35">
              <AppIcon
                name="Search"
                size={18}
                strokeWidth={1.9}
                className="text-text-muted dark:text-dark-text-muted"
              />
              <input
                ref={inputRef}
                type="text"
                placeholder="搜索文章…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="input-calligraphy flex-1 py-1 text-sm font-sans text-text-primary placeholder:text-text-muted dark:text-dark-text-primary dark:placeholder:text-dark-text-muted"
              />
              <kbd className="hidden items-center gap-1 rounded-sm border border-border-subtle bg-surface-alt px-2 py-0.5 text-[10px] font-mono font-medium text-text-muted dark:border-dark-border-subtle dark:bg-dark-surface-alt dark:text-dark-text-muted sm:inline-flex">
                ESC
              </kbd>
            </div>

            <div className="max-h-80 overflow-y-auto">
              {query && results.length === 0 && (
                <div className="px-5 py-12 text-center">
                  <p className="text-sm font-sans text-text-muted dark:text-dark-text-muted">
                    未找到相关文章
                  </p>
                </div>
              )}

              {results.map((item, index) => (
                <motion.a
                  key={item.slug}
                  href={withBase(`/articles/${item.slug}`)}
                  className="nav-catalog flex flex-col gap-1 border-b border-border-subtle px-5 py-3 transition-colors hover:bg-surface-alt/45 focus-visible:bg-surface-alt/45 dark:border-dark-border-subtle dark:hover:bg-dark-surface-alt/45 dark:focus-visible:bg-dark-surface-alt/45 last:border-b-0"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.03 }}
                  onClick={() => setIsOpen(false)}
                >
                  {(() => {
                    const normalizedTags = dedupeTags(item.tags);
                    const hitTag = normalizedTags.find((tag) =>
                      tag.toLowerCase().includes(query.toLowerCase()),
                    );
                    const primaryTag = getPrimaryTag(item.tags);

                    return (
                      <>
                  <div className="flex items-center gap-2">
                    <span className="tag-live">
                      {primaryTag}
                    </span>
                    {hitTag && hitTag !== primaryTag && (
                      <span className="tag-catalog">
                        #{hitTag}
                      </span>
                    )}
                    <span className="text-[10px] font-mono text-text-muted dark:text-dark-text-muted">
                      {item.date}
                    </span>
                  </div>
                  <span className="text-sm font-serif font-medium text-text-primary dark:text-dark-text-primary">
                    {item.title}
                  </span>
                  <span className="line-clamp-1 text-xs font-sans text-text-secondary dark:text-dark-text-secondary">
                    {item.description}
                  </span>
                      </>
                    );
                  })()}
                </motion.a>
              ))}
            </div>

            {!query && (
              <div className="border-t border-border-subtle px-5 py-6 text-center dark:border-dark-border-subtle">
                <p className="text-xs font-mono tracking-[0.08em] text-text-muted dark:text-dark-text-muted">
                  输入关键词搜索文章 ·
                  <kbd className="mx-1 rounded-sm border border-border-subtle bg-surface-alt px-1.5 py-0.5 text-[10px] dark:border-dark-border-subtle dark:bg-dark-surface-alt">
                    ⌘K
                  </kbd>
                  快速唤起
                </p>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
