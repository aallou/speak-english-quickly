import { NextResponse, type NextRequest } from 'next/server';

/** Transmet le chemin demandé aux pages : la langue de <html> en dépend pour /en/… */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set('x-speakloop-path', request.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ['/((?!_next|favicon.ico|robots.txt|sitemap.xml).*)'] };
