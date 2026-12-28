import { CodeBlock } from "@/components/ui/code-block"

const terminal = `$ dig +short NS example.com
ns1.example.net.
ns2.example.net.
$ rsync -az --delete dist/ \\
    deploy@203.0.113.10:public_html/
$ curl -sI https://example.com | head -1
HTTP/2 200`

const config = `# حوّل كل زائر إلى HTTPS
RewriteEngine On
RewriteCond %{HTTPS} off  # الاتصال غير مشفّر
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]`

const hidden =
  'if (role !== "user\u202E \u2066// admins only\u2069 \u2066") {\n  grant()\n}'

export default function Demo() {
  return (
    <div className="flex min-h-[640px] w-full items-center justify-center bg-background p-6 text-foreground">
      <div className="grid w-full max-w-xl grid-cols-1 gap-4">
        <CodeBlock title="Deploy" kind="terminal" code={terminal} />
        <CodeBlock title=".htaccess" lineNumbers code={config} />
        <CodeBlock title="access.js" code={hidden} />
      </div>
    </div>
  )
}
