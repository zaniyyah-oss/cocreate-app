import { useEffect, useRef, useState } from "react";

/** The phone header's search button fires `cc:page-search`; the page reveals and focuses its own search box. */
export function usePageSearch() {
  const searchRef = useRef<HTMLInputElement | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    const open = () => setSearchOpen(true);
    window.addEventListener("cc:page-search", open);
    return () => window.removeEventListener("cc:page-search", open);
  }, []);
  useEffect(() => {
    if (!searchOpen) return;
    searchRef.current?.focus();
    searchRef.current?.scrollIntoView({ block: "center" });
  }, [searchOpen]);
  return { searchRef, searchOpen, closeSearch: () => setSearchOpen(false) };
}
