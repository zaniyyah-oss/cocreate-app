import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { THEME_BOOT_SCRIPT, useThemeSync } from "@/lib/theme";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import GlobalBrandLoader from "../components/GlobalBrandLoader";
import { initNativeShell } from "../lib/native";
import { isStudioHost, studioHostRedirect } from "../lib/studio-host";
import { useRouterState } from "@tanstack/react-router";


function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "CoCreate" },
      { name: "description", content: "Essays, teachings, podcasts, and devotional practices for people who want to abide, not scroll." },
      { property: "og:title", content: "CoCreate" },
      { property: "og:description", content: "Essays, teachings, podcasts, and devotional practices for people who want to abide, not scroll." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "CoCreate" },
      { name: "twitter:description", content: "Essays, teachings, podcasts, and devotional practices for people who want to abide, not scroll." },
      { property: "og:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/97f7b020-a97d-498c-b48c-96b73c3f96ff/id-preview-791b5c4a--60b46e25-1586-4134-847b-bd92a07b1d28.lovable.app-1783350902595.png" },
      { name: "twitter:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/97f7b020-a97d-498c-b48c-96b73c3f96ff/id-preview-791b5c4a--60b46e25-1586-4134-847b-bd92a07b1d28.lovable.app-1783350902595.png" },
      { name: "theme-color", content: "#181A4D" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "CoCreate" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32.png" },
      { rel: "icon", type: "image/png", sizes: "64x64", href: "/favicon.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/site-apple-touch-icon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Poppins:wght@300;400;500;600;700;800;900&family=Instrument+Sans:wght@400;500;600;700&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-skin="default" data-mode="white" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <HeadContent />
      </head>
      <body suppressHydrationWarning>
        {/* Wrapper keeps app markup isolated from nodes browser extensions inject into <body>. */}
        <div id="app-root" suppressHydrationWarning>
          {children}
        </div>
        {/* Remove known extension overlays injected before hydration so React sees the server markup. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "document.querySelectorAll('#app-root [data-snapjet-overlay]').forEach(function(n){n.remove()})",
          }}
        />
        <Scripts />
      </body>

    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  useEffect(() => {
    void initNativeShell();
  }, []);
  useThemeSync();
  const loc = useRouterState({ select: (s) => s.location.href });
  useEffect(() => {
    if (!isStudioHost(window.location.hostname)) return;
    if (!document.querySelector('meta[name="robots"][data-studio]')) {
      const m = document.createElement("meta"); m.name = "robots"; m.content = "noindex"; m.setAttribute("data-studio", "1"); document.head.appendChild(m);
    }
    const to = studioHostRedirect(window.location.pathname, window.location.search);
    if (to === "/studio") window.location.replace("/studio");
    else if (to) window.location.replace(to);
  }, [loc]);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <GlobalBrandLoader />
    </QueryClientProvider>
  );
}
