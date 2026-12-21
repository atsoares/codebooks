# 05 — Frontend & Tactile Flipbook Reader Architecture

The frontend (`src/`) is a React 19 + TypeScript + Vite SPA that renders the `StoryBook` contract across four core experiences: **Developer Library**, **Project Book Cover**, **3D Open/Close + Flipbook Reader**, and **My Footprint**.

---

## Visual Architecture Overview

![SPA State Machine, 3D Transitions & Tactile Flipbook Reader](./diagrams/05-frontend-and-reader-architecture.png)

## SPA Screen State Machine (`src/App.tsx`)

```mermaid
stateDiagram-v2
    [*] --> library : Default load (GET /api/books + GET /api/auth/me)
    [*] --> cover : Deep link /?book=owner/repo or /?share=token
    [*] --> footprint : Deep link /?book=owner/repo&section=footprint

    library --> cover : Select shelf book or analyze GitHub URL
    cover --> library : Back to Library
    cover --> opening : Click "Open Book" (captures BookOriginRect)
    opening --> reader : BookOpenCloseStage animation complete
    reader --> closing : Click "Close Book" (snapshots current spread)
    closing --> cover : BookOpenCloseStage close complete
    reader --> footprint : Open "My Footprint"
    cover --> footprint : Open "My Footprint"
    footprint --> reader : Return to Flipbook
    footprint --> cover : Return to Cover
```

---

## Component & Data Flow

```mermaid
flowchart LR
    subgraph AppState["src/App.tsx (Orchestrator)"]
        State["screen, books, activeBook, perspective, shelfSource, authUser"]
        Guards["Race Guards: bookCacheRef (0ms reopen) + AbortController + monotonic requestIdRef"]
    end

    subgraph Screens["Core UI Components"]
        Lib["DeveloperLibrary.tsx (Green Reading Room shelf, URL input, @Profile explorer, Sign-in/Consent modals)"]
        Cover["ProjectBookCover.tsx + CoverArtwork.tsx (Coffee-table hardcover, provenance, Living Edition badge, Share/Refresh)"]
        Stage["BookOpenCloseStage.tsx (Centered 3D CSS hardcover swing transition)"]
        Flip["StoryFlipBook.tsx (StPageFlip curl, outer-edge drag, clickable TOC thumbing, perspective toggle, Margin Notes)"]
        Page["EditorialPageView.tsx (10+ editorial layouts, evidence citations, color-matched highlighter)"]
        Foot["MyFootprintView.tsx (Contributor timeline & collaborative context)"]
    end

    subgraph Utilities["Frontend Libraries"]
        Api["src/lib/storybookApi.ts"]
        Queue["src/lib/flipQueue.ts (Serialized page-turn queue for TOC thumbing)"]
        MdExport["src/lib/exportBookMarkdown.ts (Experimental Markdown book export)"]
    end

    AppState --> Lib
    AppState --> Cover
    AppState --> Stage
    AppState --> Flip
    AppState --> Foot
    Flip --> Page
    Flip --> Queue
    Flip --> MdExport
    AppState --> Api
```

---

## Key Frontend Engineering Details

1. **Concurrency & Race-Condition Prevention (`src/App.tsx`):**
   - `bookCacheRef` caches loaded `StoryBook` instances in memory for instant (`0ms`) reopening.
   - `AbortController` + a monotonic `requestIdRef` cancel stale in-flight fetches whenever the user switches books or navigates away, preventing late responses from hijacking the active view.
2. **Perspective Switching (`developer` ↔ `product`):**
   - Both editions are pre-composed in the same `StoryBook` payload (`book.editions.developer` and `book.editions.product`).
   - Switching perspective preserves the active spread position with an ink-refocus transition rather than resetting the reader to page 1.
3. **Serialized Page Thumbing (`src/lib/flipQueue.ts`):**
   - Clicking a chapter in the Table of Contents queues sequential page flips through `StPageFlip` so rapid clicks never corrupt flip state.
4. **Multilingual-Ready Data Contract (`src/types/storybook.ts`):**
   - All editorial copy uses `LocalizedText` (`{ default: string; translations?: Record<string, string> }`), while code, identifiers, author logins, and GitHub URLs remain untranslated.
5. **Markdown Export (`src/lib/exportBookMarkdown.ts`):**
   - Serializes a generated `StoryBook` into a clean Markdown document for offline reading or repository archaeology benchmarking.
