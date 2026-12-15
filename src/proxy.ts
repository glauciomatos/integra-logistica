import { NextResponse, type NextRequest } from "next/server";

// Verificação otimista: sem cookie de sessão, vai para o login.
// A validação real (sessão no banco, permissões, empresa) acontece no servidor, em cada página e ação.
const NOME_COOKIE = process.env.SESSION_COOKIE_NAME || "plg_sessao";
const PUBLICAS = ["/login", "/offline"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLICAS.some((p) => pathname === p || pathname.startsWith(p + "/"))) return NextResponse.next();
  if (!request.cookies.has(NOME_COOKIE)) {
    const url = new URL("/login", request.url);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|icones/).*)"],
};
