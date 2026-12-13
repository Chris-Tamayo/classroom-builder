import { Link } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';
import { routes } from '@/seo/routes';

const tools = routes.filter((r) => r.path !== '/' && !r.path.startsWith('/blog/'));
const guides = routes.filter((r) => r.path.startsWith('/blog/'));

/**
 * Sitewide footer. Plain <a> links (not hidden inside a dropdown) so crawlers and visitors can reach
 * every tool and guide from every page.
 */
const SiteFooter = () => (
  <footer className="border-t bg-muted/30 mt-16 print:hidden">
    <div className="container mx-auto px-4 py-10 max-w-6xl">
      <div className="grid gap-8 sm:grid-cols-3">
        <div>
          <Link to="/" className="flex items-center gap-2 font-bold text-lg">
            <GraduationCap className="h-5 w-5 text-primary" aria-hidden="true" />
            ClassroomBuilder
          </Link>
          <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
            Free tools for students and teachers. No accounts, and your data stays in your browser.
          </p>
        </div>
        <nav aria-label="Free tools">
          <h2 className="text-sm font-semibold mb-3">Free tools</h2>
          <ul className="space-y-2 text-sm">
            {tools.map((r) => (
              <li key={r.path}>
                <Link to={r.path} className="text-muted-foreground hover:text-primary transition-colors">
                  {r.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Guides">
          <h2 className="text-sm font-semibold mb-3">Guides</h2>
          <ul className="space-y-2 text-sm">
            {guides.map((r) => (
              <li key={r.path}>
                <Link to={r.path} className="text-muted-foreground hover:text-primary transition-colors">
                  {r.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <p className="mt-8 text-xs text-muted-foreground">© {new Date().getFullYear()} ClassroomBuilder. Built for students, by students.</p>
    </div>
  </footer>
);

export default SiteFooter;
