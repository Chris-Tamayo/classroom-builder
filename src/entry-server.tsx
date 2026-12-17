import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AppRoutes } from './AppRoutes';

/**
 * Build-time renderer, used only by scripts/postbuild-seo.mjs. It renders a page to plain HTML so
 * crawlers that do not run JavaScript (ChatGPT, Perplexity and others) read the full page text, not
 * just a summary. The browser app then replaces this markup when it starts, exactly as before.
 */
export function render(path: string): string {
  const queryClient = new QueryClient();
  return renderToString(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <StaticRouter location={path}>
          <AppRoutes />
        </StaticRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}
