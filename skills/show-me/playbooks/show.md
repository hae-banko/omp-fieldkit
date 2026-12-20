# Show It Visually

Use when the user wants a concise visual explanation of a code architecture, flow, UI, state change, file structure, or concept.

1. **Choose the view.** Focus on what the user named and choose the smallest representation below that makes the relationships clear.
   _Done when:_ The view has a clear subject and excludes unrelated layers.
2. **Ground the visual.** Check labels, arrows, paths, or changes against the relevant artifact. Prefer native rendering (including Mermaid) over HTML when it does the job. For a rich standalone HTML visual, write it and open it with an available system tool.
   _Done when:_ The visual is accurate, and any HTML artifact has a path and known open status.

## Visual Representations

Pick the format that best fits the subject:

### 1. Mermaid Diagrams
Use ` ```mermaid ` blocks for component interaction, system architecture, state machines, sequence flows, and data pipelines.
*(Note: oh-my-pi TUI renders Mermaid blocks natively as ASCII)*

```mermaid
graph TD
    Client[Client App] --> API[API Gateway]
    API --> Auth[Auth Service]
    API --> Store[(Data Store)]
```

### 2. Pseudocode
Use high-level pseudocode for logic, algorithms, or complex multi-step decision routines when real code syntax would obscure the core algorithm.

### 3. Call Trees
Use indented call trees for runtime control flow, function invocation hierarchies, stack transitions, or dispatch sequences.

```
main()
└── processBatch(items)
    ├── validateItem(item)
    └── dispatchEvent(event)
        └── Bus.publish(payload)
```

### 4. Component Trees
Use nested JSX/TSX or indented component trees for UI structure, slot placement, and parent-child component hierarchies.

```tsx
<AppLayout>
  <Sidebar>
    <Navigation />
  </Sidebar>
  <MainContent>
    <Header />
    <DashboardGrid />
  </MainContent>
</AppLayout>
```

### 5. Shallow File Trees
Use focused file trees to explain module boundaries, file responsibility, or proposed directory reorganization. Keep them shallow and omit unrelated boilerplate.

```
src/
├── core/
│   ├── engine.ts       # Main execution loop
│   └── dispatcher.ts   # Event router
└── ui/
    └── renderer.ts     # Rendering pipeline
```

### 6. Targeted Diffs
Use unified `diff` blocks to illustrate targeted changes (component updates, layout shifts, call tree refactoring, or state schema changes).

```diff
- const data = fetchSync(url);
+ const data = await fetchAsync(url);
```

### 7. Full Code Blocks
Use full code blocks when exact syntax context, type signatures, or structural code details are needed to complete the picture.

### 8. Focused HTML Artifacts
For visual UI designs, complex mockups, component layouts, or rich infographics:
- Generate a standalone, focused HTML file with self-contained styling and structure.
- Open the artifact using available system tools (`xdg-open`, `wslview`, or system browser) so the user can inspect the visual artifact immediately.

## Reply

Start with the visual or its artifact link and a short contextual header. Add only the explanation needed to read the visual.
