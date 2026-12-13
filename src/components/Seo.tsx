import { useEffect } from 'react';
import { getRoute } from '@/seo/routes';
import { applyHead } from '@/seo/applyHead';

/** Drop <Seo path="/your-route" /> into a page. All copy lives in src/seo/routes.json. */
export const Seo = ({ path }: { path: string }) => {
  useEffect(() => {
    const route = getRoute(path);
    if (!route) {
      if (import.meta.env.DEV) console.warn(`[Seo] no entry in routes.json for "${path}"`);
      return;
    }
    return applyHead(route);
  }, [path]);
  return null;
};

export default Seo;
