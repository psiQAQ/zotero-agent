const test = require("node:test");
const assert = require("node:assert/strict");

global.ztoolkit = { log() {} };

test("get_content reads Zotero's cache path and reports a partial PDF index", async () => {
  let readPath = null;
  global.Zotero = {
    FullText: {
      getItemCacheFile: () => ({
        path: "D:\\Zotero\\storage\\STZYQAP5\\.zotero-ft-cache",
        exists: () => true,
      }),
      getIndexedState: async () => 2,
      getPages: async () =>
        new Proxy(
          { indexedPages: 100, total: 1538 },
          {
            get(target, property) {
              if (property === "then") return undefined;
              if (!(property in target))
                throw new Error(`DB column '${String(property)}' not found`);
              return target[property];
            },
          },
        ),
    },
    File: {
      getContentsAsync: async (path) => {
        readPath = path;
        return "Computational Fluid Dynamics";
      },
    },
  };

  const {
    UnifiedContentExtractor,
  } = require("../.tmp-test/unifiedContentExtractor.js");
  const extractor = new UnifiedContentExtractor();
  const result = await extractor.getZoteroCachedFulltext({ id: 2273 });

  assert.equal(readPath, "D:\\Zotero\\storage\\STZYQAP5\\.zotero-ft-cache");
  assert.deepEqual(result, {
    content: "Computational Fluid Dynamics",
    indexedState: 2,
    indexedPages: 100,
    totalPages: 1538,
    partial: true,
  });
});

test("search_fulltext uses Zotero's native fulltext index instead of scanning the library", async () => {
  const conditions = [];
  const parent = {
    id: 10,
    key: "IYWFU22L",
    itemType: "book",
    getDisplayTitle: () => "Computational Fluid Dynamics",
  };
  const attachment = {
    id: 11,
    key: "STZYQAP5",
    isAttachment: () => true,
    parentItem: parent,
    attachmentFilename: "Computational Fluid Dynamics.pdf",
  };

  global.Zotero = {
    Libraries: { userLibraryID: 1 },
    FullText: {
      getItemCacheFile: () => ({
        path: "D:\\Zotero\\storage\\STZYQAP5\\.zotero-ft-cache",
        exists: () => true,
      }),
      getIndexedState: async () => 2,
      getPages: async () => ({ indexedPages: 100, total: 1538 }),
    },
    File: {
      getContentsAsync: async () =>
        "...Computational Fluid Dynamics: The Basics with Applications...",
    },
    Search: class {
      constructor() {
        this.conditions = [];
      }
      addCondition(...condition) {
        conditions.push(condition);
        this.conditions.push(condition);
      }
      async search() {
        return this.conditions.some(
          ([field, operator, value]) =>
            field === "itemType" && operator === "is" && value === "attachment",
        )
          ? [attachment.id]
          : [];
      }
    },
    Items: {
      getAll: async () => [],
      get: (id) =>
        id === attachment.id ? attachment : id === parent.id ? parent : null,
      getAsync: async (ids) =>
        Array.isArray(ids)
          ? ids.map((id) => (id === parent.id ? parent : attachment))
          : null,
    },
    DB: {
      valueQueryAsync: async () => {
        throw new Error("no such table: fulltextContent");
      },
    },
  };

  const { FulltextService } = require("../.tmp-test/fulltextService.js");
  const result = await new FulltextService().searchFulltext(
    "Computational Fluid Dynamics",
    { libraryID: 1, maxResults: 10 },
  );

  assert.equal(result.totalResults, 1);
  assert.equal(result.results[0].itemKey, "IYWFU22L");
  assert.match(
    result.results[0].matches[0].context,
    /Computational Fluid Dynamics/,
  );
  assert.deepEqual(conditions.slice(0, 2), [
    ["fulltextContent", "contains", "Computational Fluid Dynamics"],
    ["itemType", "is", "attachment"],
  ]);
});

test("uncached Zotero 11 PDFs use the native document worker by attachment ID", async () => {
  const { PDFProcessor } = require("../.tmp-test/pdfProcessor.js");
  const zotero = {
    version: "11.0",
    PDFWorker: {
      async getFullText(id) {
        assert.equal(id, 42);
        return { text: "Quartz prism", totalPages: 1 };
      },
    },
  };
  const processor = new PDFProcessor({ getGlobal: () => zotero, log() {} });
  assert.equal(await processor.extractText("fixture.pdf", 42), "Quartz prism");
  zotero.PDFWorker.getFullText = async () => ({ text: "" });
  await assert.rejects(processor.extractText("empty.pdf", 42), /empty result/);
});
