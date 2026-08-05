declare let Zotero: any;

export interface ZoteroCachedFulltext {
  content: string;
  indexedState?: number;
  indexedPages?: number;
  totalPages?: number;
  partial: boolean;
}

export async function readZoteroFulltextCache(
  attachment: any,
): Promise<ZoteroCachedFulltext | null> {
  const fulltext = Zotero.FullText || Zotero.Fulltext;
  const cacheFile = fulltext?.getItemCacheFile?.(attachment);
  if (
    !cacheFile?.path ||
    (typeof cacheFile.exists === "function" && !cacheFile.exists())
  ) {
    return null;
  }

  const content = String(await Zotero.File.getContentsAsync(cacheFile.path));
  if (!content.trim()) return null;

  const indexedState = await fulltext.getIndexedState?.(attachment);
  const pages = await fulltext.getPages?.(attachment.id);
  const indexedPages = pages ? Number(pages.indexedPages) : undefined;
  const totalPages = pages ? Number(pages.total) : undefined;
  const partial =
    Number.isFinite(indexedPages) && Number.isFinite(totalPages)
      ? indexedPages! < totalPages!
      : indexedState === fulltext.INDEX_STATE_PARTIAL;

  return { content, indexedState, indexedPages, totalPages, partial };
}
