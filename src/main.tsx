import "@fontsource-variable/golos-text";
import "@fontsource-variable/unbounded";
import "./styles/app.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import { DocumentSync } from "./components/Shell";
import { createRouter } from "./router";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (count, err) =>
        count < 2 &&
        (err as { retryable?: boolean }).retryable !== false &&
        (err as { status?: number }).status !== 404,
      refetchOnWindowFocus: false,
    },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <DocumentSync />
      <RouterProvider router={createRouter()} />
    </QueryClientProvider>
  </StrictMode>,
);
