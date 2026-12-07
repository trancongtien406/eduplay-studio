import { Controller, Get, Res } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import type { Response } from 'express';

interface RouteEntry {
  method: string;
  path: string;
}

@Controller('docs')
export class DocsController {
  constructor(private readonly adapterHost: HttpAdapterHost) {}

  @Get('openapi.json')
  spec() {
    return openApi(listRoutes(this.adapterHost));
  }

  @Get()
  page(@Res() res: Response) {
    const spec = openApi(listRoutes(this.adapterHost));
    res.type('html').send(render(spec));
  }
}

function listRoutes(host: HttpAdapterHost): RouteEntry[] {
  const app = host.httpAdapter.getInstance() as { _router?: { stack: Layer[] } };
  const found: RouteEntry[] = [];
  walk(app._router?.stack ?? [], '', found);
  const unique = new Map<string, RouteEntry>();
  for (const route of found) {
    if (!route.path.startsWith('/v1/')) continue;
    unique.set(`${route.method} ${route.path}`, route);
  }
  return [...unique.values()].sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));
}

interface Layer {
  route?: { path: string; methods: Record<string, boolean> };
  handle?: { stack?: Layer[] };
  regexp?: { toString: () => string };
  path?: string;
}

function walk(stack: Layer[], prefix: string, out: RouteEntry[]): void {
  for (const layer of stack) {
    if (layer.route) {
      const path = `${prefix}${layer.route.path}`.replace(/\/+/g, '/');
      for (const [method, enabled] of Object.entries(layer.route.methods)) {
        if (enabled) out.push({ method: method.toUpperCase(), path });
      }
    } else if (layer.handle?.stack) {
      walk(layer.handle.stack, prefix, out);
    }
  }
}

function openApi(routes: RouteEntry[]) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const route of routes) {
    const path = route.path.replace(/:([A-Za-z0-9_]+)/g, '{$1}');
    const item = paths[path] ?? {};
    item[route.method.toLowerCase()] = {
      summary: summaryFor(route.method, path),
      responses: { '200': { description: 'Thành công' }, '400': { description: 'Dữ liệu không hợp lệ' }, '401': { description: 'Cần đăng nhập' }, '403': { description: 'Không có quyền' } },
    };
    paths[path] = item;
  }
  return {
    openapi: '3.0.3',
    info: {
      title: 'EduPlay Studio API',
      version: '0.1.0',
      description: 'Sinh từ các route đang chạy của API. Cookie phiên giáo viên hoặc Bearer token.',
    },
    servers: [{ url: '/' }],
    paths,
  };
}

function summaryFor(method: string, path: string): string {
  const known: Record<string, string> = {
    'GET /v1/health': 'Sức khỏe API, Postgres và Redis',
    'POST /v1/auth/login': 'Đăng nhập giáo viên, đặt cookie phiên',
    'POST /v1/auth/signup': 'Tạo trường và giáo viên đầu tiên',
    'GET /v1/auth/me': 'Phiên hiện tại',
    'POST /v1/sessions/join': 'Học sinh vào phòng bằng mã, không tài khoản',
    'POST /v1/sessions': 'Giáo viên mở phòng từ bản game đã xuất bản',
    'POST /v1/sessions/{id}/commands': 'Lệnh phòng, idempotent theo commandId',
    'GET /v1/sessions/{id}/snapshot': 'Ảnh phòng để nối lại',
    'GET /v1/reports/{sessionId}': 'Báo cáo học tập và kết quả game',
    'GET /v1/docs': 'Trang tài liệu này',
    'GET /v1/docs/openapi.json': 'Đặc tả OpenAPI',
  };
  return known[`${method} ${path}`] ?? `${method} ${path}`;
}

function render(spec: ReturnType<typeof openApi>): string {
  const rows = Object.entries(spec.paths)
    .flatMap(([path, methods]) => Object.keys(methods).map((method) => `<tr><td>${method.toUpperCase()}</td><td><code>${path}</code></td><td>${summaryFor(method.toUpperCase(), path)}</td></tr>`))
    .join('');
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>EduPlay API</title>
<style>body{font-family:sans-serif;margin:2rem;background:#f3efe4;color:#1c2430}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #e0d6c6;text-align:left;padding:.4rem}code{font-size:.95em}</style>
</head><body><h1>EduPlay Studio API</h1><p>Đặc tả sinh từ route đang chạy. <a href="/v1/docs/openapi.json">openapi.json</a></p>
<table><thead><tr><th>Method</th><th>Đường dẫn</th><th>Mô tả</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
}
