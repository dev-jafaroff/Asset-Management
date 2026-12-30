import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale, LOCALE_COOKIE } from "@/i18n/routing";
import { LOGIN_PATH, RETURN_TO_PARAM } from "@/lib/auth/entra";
import { getAuth } from "@/lib/auth/server";

// Nothing in the app is served without a valid session. The session is read
// from its encrypted cookie, so this costs no database query. Pages and
// Server Actions still ask getCurrentUser() for the person and their role.
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");

  if (pathname !== LOGIN_PATH) {
    const session = await getAuth().api.getSession({
      headers: request.headers,
    });
    if (!session) {
      if (isApi) return new Response("Sign in first.", { status: 401 });
      // Back to the same page after signing in, e.g. a scanned label.
      const login = new URL(LOGIN_PATH, request.url);
      if (pathname !== "/") {
        login.searchParams.set(RETURN_TO_PARAM, `${pathname}${search}`);
      }
      return NextResponse.redirect(login);
    }
  }

  return isApi ? NextResponse.next() : servePickedLanguage(request);
}

// Pages live in app/[locale]/; the URL in the browser has no language in it,
// so the page is served from the folder of the picked one (English unless
// another was picked).
function servePickedLanguage(request: NextRequest) {
  const picked = request.cookies.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(picked) ? picked : defaultLocale;
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${request.nextUrl.pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Everything except Better Auth's own endpoints, the health check, the
  // scheduled jobs (they check CRON_SECRET themselves), the API for other
  // systems (it checks API_KEYS itself), Next's files and the files in
  // public/ (anything with a dot). The login page is served in the picked
  // language too, without a session check.
  matcher: ["/((?!api/auth|api/health|api/cron|api/v1/|_next/|.*\\..*).*)"],
};
