import { NextResponse, type NextRequest } from "next/server";
import { exerciseSlugs } from "@/data/exercises/slugs";
import { calculators } from "@/data/calculators";
import { routines } from "@/data/routines";
import { lifts } from "@/lib/calc/strength";

/**
 * Real 404s for unknown detail pages.
 *
 * With Cache Components, `dynamicParams = false` isn't available, so a mistyped
 * URL like /exercises/foo would stream the not-found UI with a 200 status
 * (a "soft 404" that search engines dislike). This proxy checks the slug
 * against the known lists first and rewrites unknown ones to the 404 page.
 */
const known: Record<string, Set<string>> = {
  exercises: new Set(exerciseSlugs),
  calculators: new Set(calculators.map((c) => c.slug)),
  routines: new Set(routines.map((r) => r.id)),
  "strength-standards": new Set(Object.keys(lifts)),
};

const PUBLIC_ADMIN = new Set(["/admin/login", "/admin/setup"]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Admin: quick cookie check so signed-out visitors go straight to the sign-in page.
  // (The real check happens on the server for every page and action.)
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (!PUBLIC_ADMIN.has(pathname) && !request.cookies.has("sfc_session")) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    return NextResponse.next();
  }

  const [, section, slug] = pathname.split("/");
  if (slug && known[section] && !known[section].has(decodeURIComponent(slug))) {
    return NextResponse.rewrite(new URL("/not-found-page", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Only the four detail routes; never static files or images under them
  matcher: ["/exercises/:slug", "/calculators/:slug", "/routines/:slug", "/strength-standards/:slug", "/admin", "/admin/:path*"],
};
